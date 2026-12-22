"""Replace pixels in the supplied Drifter BC7/BC4/BC5 resources.

Inputs are Pillow images, with (0,0) at top left. The compiled material packs
a mask into color alpha. atlas() and replace() set that mask to zero on the
Drifter color resources, matching the source. Pass packed_alpha=True to
replace() to explicitly supply a fourth channel.
"""
import io
import struct
from pathlib import Path
import numpy as np
from PIL import Image


def _layout(data):
    size, version, _, directory, count = struct.unpack_from('<IHHII', data)
    if version != 12:
        raise ValueError('Expected Source 2 resource header 12')
    for i in range(count):
        p = 8 + directory + i * 12
        tag, offset, length = struct.unpack_from('<4sII', data, p)
        if tag == b'DATA':
            p += 4 + offset
            break
    else:
        raise ValueError('Missing DATA block')
    ver, flags, *avg, w, h, depth, fmt, levels, _, extra, n = struct.unpack_from('<HH4fHHHBBIII', data, p)
    if ver != 1 or flags != 0 or depth != 1 or fmt not in (20, 21, 27) or p + length != size:
        raise ValueError('Expected 2D Source 2 BC7/BC5/BC4 texture')
    thumbnail = None
    for i in range(n):
        e = p + 32 + extra + i * 12
        key, off, length = struct.unpack_from('<III', data, e)
        if key == 1 and length == 1024:
            thumbnail = e + 4 + off
            if thumbnail + 1024 > size:
                raise ValueError('Invalid thumbnail bounds')
        if key == 4:
            raise ValueError('Secondary compression is not supported')
    mips = [(max(1,w >> i), max(1,h >> i)) for i in range(levels)]
    expect = sum(((x+3)//4)*((y+3)//4)*(8 if fmt == 27 else 16) for x,y in mips)
    if size + expect != len(data):
        raise ValueError('Unexpected mip chain or compression')
    return size, p, thumbnail, fmt, mips


def _bc7(blocks):
    """One BC7 mode-6 block per row. Fit endpoints to the dominant color axis."""
    x = blocks.astype(np.float32)
    centered = x - x.mean(axis=1, keepdims=True)
    # Start with the widest color channel to avoid cancellation in complementary colors.
    seed = (x.max(1)-x.min(1)).argmax(1)
    axis = np.eye(4,dtype=np.float32)[seed]
    cov = np.einsum('bpc,bpd->bcd',centered,centered)
    for _ in range(3):
        axis = np.einsum('bcd,bd->bc', cov, axis)
        axis /= np.maximum(1e-9,np.sqrt((axis*axis).sum(1,keepdims=True)))
    t = np.einsum('bpc,bc->bp',centered,axis)
    bounds = np.stack([t.min(1),t.max(1)],1)
    end = x.mean(1,keepdims=True) + axis[:,None,:] * bounds[:,:,None]
    # Both single-subset endpoints share their own low bit across all four channels.
    parity = np.rint(end[:,:,3]).astype(np.int32)&1
    end7 = np.rint((end-parity[:,:,None])*.5).clip(0,127).astype(np.uint64)
    ep = (end7*2+parity[:,:,None].astype(np.uint64)).astype(np.float32)
    d = ep[:,1,:] - ep[:,0,:]
    u = np.einsum('bpc,bc->bp',x-ep[:,:1,:],d)
    u /= np.maximum(1., (d*d).sum(1,keepdims=True))
    idx = np.rint(u*15).clip(0,15).astype(np.uint64)
    # Mode 6 omits the high bit of the anchor texel. Swap endpoints if needed.
    swap = idx[:,0] > 7
    idx[swap] = 15-idx[swap]
    end7[swap] = end7[swap,::-1]
    parity[swap] = parity[swap,::-1]
    lo = np.full(len(x), 1<<6, dtype=np.uint64)
    for c in range(4):
        lo |= (end7[:,0,c] << (7+14*c)) | (end7[:,1,c] << (14+14*c))
    lo |= parity[:,0].astype(np.uint64)<<63
    hi = parity[:,1].astype(np.uint64) | idx[:,0]<<1
    for i in range(1,16):
        hi |= idx[:,i] << (4*i)
    return np.stack([lo,hi],axis=1).astype('<u8').tobytes()


def _bc4(x):
    lo,hi = x.min(1),x.max(1)
    fraction = (hi[:,None]-x).astype(np.float32)/np.maximum(1,hi-lo)[:,None]
    idx = np.array([0,2,3,4,5,6,7,1],dtype=np.uint64)[np.rint(fraction*7).astype(np.int32)]
    out = hi.astype(np.uint64) | (lo.astype(np.uint64)<<8)
    for i in range(16):
        out |= idx[:,i] << (16+i*3)
    return out


def _encode(im,fmt):
    w,h = im.size
    arr = np.asarray(im)
    if w%4 or h%4:
        arr = np.pad(arr, ((0,(-h)%4),(0,(-w)%4),(0,0)),mode='edge')
    blocks = arr.reshape((h+3)//4,4,(w+3)//4,4,4).transpose(0,2,1,3,4).reshape(-1,16,4)
    out = bytearray()
    for i in range(0,len(blocks),8192):
        b = blocks[i:i+8192]
        if fmt == 20:
            out.extend(_bc7(b))
        elif fmt == 27:
            out.extend(_bc4(b[:,:,0]).astype('<u8').tobytes())
        elif fmt == 21:
            out.extend(np.stack([_bc4(b[:,:,0]),_bc4(b[:,:,1])],axis=1).astype('<u8').tobytes())
    return bytes(out)


def _resize(im,dims):
    # A packed alpha channel is independent data. Never premultiply it into RGB.
    return Image.merge('RGBA', [c.resize(dims, Image.Resampling.LANCZOS) for c in im.split()])


def replace(src_path, dst_path, image, *, packed_alpha=False):
    """Create a pixel override from an existing .vtex_c and return the output path."""
    src, dst = Path(src_path), Path(dst_path)
    if src.resolve() == dst.resolve():
        raise ValueError('Keep the source and destination separate')
    data = src.read_bytes()
    size, p, thumbnail, fmt, mips = _layout(data)
    header = bytearray(data[:size])
    im = image.convert('RGBA')
    if not packed_alpha and ('_color_' in src.name or '_sss_' in src.name or fmt in (21,27)):
        im.putalpha(0)
    constant = all(lo==hi for lo,hi in im.getextrema())
    if constant:
        block = _encode(Image.new('RGBA',(4,4),im.getpixel((0,0))),fmt)
    elif im.size != mips[0]:
        im = _resize(im, mips[0])
    # Update embedded 32x32 DXT5 preview and average reflectivity.
    tiny = _resize(im, (32,32))
    if fmt in (21,27):
        red, green, _, _ = tiny.split()
        zero = Image.new('L',(32,32),0)
        tiny = Image.merge('RGBA',(red,green if fmt == 21 else zero,zero,zero))
    if thumbnail is not None:
        stream = io.BytesIO()
        tiny.save(stream,format='DDS',pixel_format='DXT5')
        raw = stream.getvalue()[128:]
        if len(raw) != 1024:
            raise ValueError('Expected 32x32 DXT5 thumbnail')
        header[thumbnail:thumbnail+1024] = raw
    values = np.asarray(tiny,dtype=np.float32) / 255
    if fmt == 20 and ('_color_' in src.name or '_sss_' in src.name):
        rgb = values[:,:,:3]
        values[:,:,:3] = np.where(rgb<.04045, rgb/12.92, ((rgb+.055)/1.055)**2.4)
    struct.pack_into('<4f',header,p+4,*values.mean((0,1)))
    levels = []
    for dims in mips:
        if constant:
            levels.append(block*(((dims[0]+3)//4)*((dims[1]+3)//4)))
        else:
            if im.size != dims:
                im = _resize(im,dims)
            levels.append(_encode(im,fmt))
    result = bytes(header) + b''.join(reversed(levels))
    if len(result) != len(data) or _layout(result) != _layout(data):
        raise ValueError('Texture layout changed unexpectedly')
    dst.parent.mkdir(parents=True,exist_ok=True)
    dst.write_bytes(result)
    return dst


def atlas(materials_src_dir, materials_dst_dir, image, *, material='lower_body'):
    """Return the replacement files for one Drifter body material."""
    recipes = {
        'lower_body': [('color',image),('ao',(255,0,0,0)),('sss_trans',(0,0,0,0))],
        'upper_body': [('color',image),('ao',(255,0,0,0)),('sss_color',(0,0,0,0)),('rim_mask',(255,0,0,0))],
        'head': [('color',image),('ao',(255,0,0,0)),('selfillum',(0,0,0,0)),('normal',(128,128,230,255)),('detail',(128,128,128,255))],
        'hair': [('color',image)],
        'teeth': [('color',image)],
        'eyes': [('color',image)],
    }
    files = []
    for name,pixels in recipes[material]:
        src, = Path(materials_src_dir).glob('drifter_'+material+'_'+name+'_*.*' )
        if isinstance(pixels, tuple):
            pixels = Image.new('RGBA', (4,4), pixels)
        files.append(replace(src,Path(materials_dst_dir)/src.name,pixels))
    if material in ('teeth','hair','eyes'):
        stem = 'drifter_eye_selfillum' if material=='eyes' else 'drifter_head_selfillum'
        src, = Path(materials_src_dir).glob(stem+'_*.*')
        files.append(replace(src,Path(materials_dst_dir)/src.name,Image.new('L',(4,4),0)))
    return files


def decode(path, mip=0):
    """Read a replacement mip using Pillow's independent BCn decoder."""
    data = Path(path).read_bytes()
    _, _, _, fmt, mips = _layout(data)
    if not 0 <= mip < len(mips):
        raise ValueError('Invalid mip index')
    end = len(data)
    for i, (w, h) in enumerate(mips):
        n = ((w+3)//4)*((h+3)//4)*(8 if fmt == 27 else 16)
        if i == mip:
            mode, kind = {20:('RGBA',7), 27:('L',4), 21:('RGB',5)}[fmt]
            return Image.frombytes(mode,(w,h),data[end-n:end],'bcn',kind)
        end -= n
