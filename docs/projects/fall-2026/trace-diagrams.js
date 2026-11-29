const TraceDiagrams = (function(E){
"use strict";
// Coordinates, paths and label anchors describe layout only. The machine's groups
// supply every arrow's endpoints, scanned symbols, written symbol and direction.
const layouts={
 even:{w:820,h:440,n:{s0:[115,205],sE:[415,105],sO:[415,325],acc:[735,105],rej:[735,325]},e:{
 "s0:sE":["M140 196 L390 114",245,135],
 "s0:sO":["M140 215 L390 316",245,288],
 "s0:rej":["M115 232 L115 407 L735 407 L735 352",420,423],
 "sE:sE":["M398 83 C355 14 475 14 432 83",415,25],
 "sE:sO":["M401 129 L401 300",344,213],
 "sE:acc":["M442 105 L708 105",575,85],
 "sO:sE":["M429 301 L429 130",488,213],
 "sO:sO":["M397 345 C355 397 475 397 433 345",415,384],
 "sO:rej":["M442 325 L708 325",575,305]}},
 length:{w:710,h:320,n:{sE:[115,160],sO:[380,160],acc:[115,55],rej:[640,160]},e:{
 "sE:sO":["M139 148 C220 82 274 82 356 148",248,98],
 "sO:sE":["M356 172 C274 238 220 238 139 172",248,221],
 "sE:acc":["M115 133 L115 82",53,105],
 "sO:rej":["M407 160 L613 160",510,140]}},
 flip:{w:720,h:285,n:{s0:[120,160],s1:[365,160],acc:[610,160]},e:{
 "s0:s0":["M102 140 C52 35 188 35 138 140",120,53],
 "s0:s1":["M147 160 L338 160",242,140],
 "s1:s1":["M347 140 C297 35 433 35 383 140",365,53],
 "s1:acc":["M392 160 L583 160",487,140]}},
 power:{w:1050,h:535,n:{q0:[110,165],q1:[345,165],acc:[580,165],q2:[345,355],q3:[580,355],rej:[855,355],q4:[110,355]},e:{
 "q0:q1":["M137 165 L318 165",227,145],
 "q0:rej":["M110 138 L110 48 L960 48 L960 355 L882 355",540,29],
 "q1:q1":["M328 144 C280 72 410 72 362 144",345,91],
 "q1:q2":["M345 192 L345 328",402,253],
 "q1:acc":["M372 165 L553 165",462,145],
 "q2:q2":["M328 376 C280 457 410 457 362 376",345,442],
 "q2:q3":["M369 343 C440 295 485 295 556 343",462,305],
 "q2:q4":["M318 355 L137 355",227,335],
 "q3:q2":["M556 367 C485 417 440 417 369 367",462,408],
 "q3:q3":["M563 376 C515 457 645 457 597 376",580,442],
 "q3:rej":["M607 355 L828 355",717,335],
 "q4:q4":["M93 376 C45 457 175 457 127 376",110,442],
 "q4:q0":["M110 328 L110 192",172,253]}},
 add:{w:1230,h:725,n:{s0:[100,155],s1:[300,155],s2:[500,155],s3:[700,155],s4:[900,155],acc:[1110,155],s5:[700,365],s6:[500,365],s7:[500,595],s8:[300,595],s9:[100,595]},e:{
 "s0:s0":["M83 134 C34 55 166 55 117 134",100,68],
 "s0:s1":["M127 155 L273 155",200,135],
 "s1:s2":["M327 155 L473 155",400,122],
 "s2:s2":["M483 134 C434 55 566 55 517 134",500,68],
 "s2:s3":["M527 155 L673 155",600,135],
 "s3:s4":["M727 155 L873 155",800,135],
 "s3:s5":["M700 182 L700 338",765,253],
 "s3:s7":["M724 167 C1060 235 1050 595 527 595",959,478],
 "s4:s4":["M883 134 C834 42 966 42 917 134",900,51],
 "s4:acc":["M927 155 L1083 155",1005,122],
 "s5:s5":["M724 377 C800 425 800 305 724 353",797,370],
 "s5:s6":["M673 365 L527 365",600,397],
 "s6:s2":["M500 338 L500 182",559,237],
 "s7:s7":["M483 616 C434 696 566 696 517 616",500,682],
 "s7:s6":["M500 568 L500 392",559,482],
 "s7:s8":["M473 595 L327 595",400,575],
 "s8:s2":["M316 573 C380 470 385 255 484 177",404,449],
 "s8:s9":["M273 595 L127 595",200,575],
 "s9:s2":["M111 570 C145 340 225 240 474 164",219,305],
 "s9:s9":["M83 616 C34 696 166 696 117 616",100,682]}}
};
const esc=s=>String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[c]);
function edges(m,id){
 const layout=layouts[id];if(!layout)throw Error("No diagram for "+id);
 const grouped={};for(const rule of m.groups){const key=rule[0]+":"+rule[2];(grouped[key]??=[]).push(rule);}
 if(Object.keys(grouped).length!==Object.keys(layout.e).length||Object.keys(grouped).some(k=>!layout.e[k]))throw Error("Diagram routes do not match rules: "+id);
 if(m.states.some(k=>!layout.n[k])||Object.keys(layout.n).length!==m.states.length)throw Error("Diagram nodes do not match states: "+id);
 return Object.entries(grouped).map(([key,rs])=>({key,from:rs[0][0],to:rs[0][2],route:layout.e[key],rules:rs,labels:rs.map(r=>[...r[1]].map(E.fmt).join(",")+" → "+(r[3]===null?"same":E.fmt(r[3]))+", "+(r[4]===1?"R":"L"))}));
}
function render(m,id,c,draft,prefix="main"){
 const l=layouts[id],arrows=edges(m,id),arrow=prefix+"-arrow",hot=prefix+"-current";
 let g='<svg class="diagram" viewBox="-20 -20 '+(l.w+40)+' '+(l.h+40)+'" role="group" aria-label="State diagram"><defs><marker id="'+arrow+'" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto"><path d="M0 0 L7 4 L0 8 Z" fill="#8194ae"/></marker><marker id="'+hot+'" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto"><path d="M0 0 L7 4 L0 8 Z" fill="#caa34a"/></marker></defs>';
 const [sx,sy]=l.n[m.states[0]];
 g+='<path class="edge" d="M'+(sx-75)+' '+sy+' L'+(sx-28)+' '+sy+'" marker-end="url(#'+arrow+')"/><text class="start-label" x="'+(sx-74)+'" y="'+(sy-10)+'">start</text>';
 for(const e of arrows){const on=e.from===c.state,cl=on?" current-edge":"";
 g+='<path class="edge'+cl+'" data-edge="'+e.key+'" data-from="'+e.from+'" data-to="'+e.to+'" d="'+e.route[0]+'" marker-end="url(#'+(on?hot:arrow)+')"><title>'+esc(e.from+" → "+e.to+": "+e.labels.join("; "))+'</title></path>';}
 for(const e of arrows){const on=e.from===c.state,cl=on?" current-edge":"",[,x,y]=e.route;
 const lineHeight=17,width=Math.max(...e.labels.map(t=>[...t.normalize("NFC")].filter(c=>c!=="̲").length))*8.2+12,height=lineHeight*e.labels.length+6;
 g+='<g data-edge-label="'+e.key+'"><rect class="edge-label-bg'+cl+'" x="'+(x-width/2)+'" y="'+(y-13)+'" width="'+width+'" height="'+height+'" rx="4"/>';
 e.labels.forEach((t,i)=>g+='<text class="edge-label'+cl+'" x="'+x+'" y="'+(y+i*lineHeight)+'" text-anchor="middle">'+esc(t)+'</text>');g+='</g>';}
 for(const [s,[x,y]] of Object.entries(l.n)){const halted=s==="acc"||s==="rej";
 g+='<g class="node '+(s===c.state?"current ":"")+(draft.state===s?"selected":"")+'" data-state="'+s+'" tabindex="0" role="button" aria-label="Select next state '+esc(s)+'"><circle cx="'+x+'" cy="'+y+'" r="26"/>'+(halted?'<circle class="halt-ring" cx="'+x+'" cy="'+y+'" r="21"/>':"")+'<text x="'+x+'" y="'+(y+6)+'" text-anchor="middle">'+esc(s)+'</text></g>';}
 return g+"</svg>";
}
return {layouts,edges,render};
})(LabEngine);
