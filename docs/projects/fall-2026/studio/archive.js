// Small, uncompressed ZIP writer for local student work. No code is executed.
(function(root,make){
  if(typeof module==="object"&&module.exports)module.exports=make();
  else root.StudioArchive=make();
})(globalThis,function(){
  "use strict";
  const pom=`<project xmlns="http://maven.apache.org/POM/4.0.0">
  <modelVersion>4.0.0</modelVersion>
  <groupId>practice</groupId>
  <artifactId>studio</artifactId>
  <version>1.0</version>
  <properties>
    <maven.compiler.release>21</maven.compiler.release>
    <project.build.sourceEncoding>UTF-8</project.build.sourceEncoding>
  </properties>
  <dependencies>
    <dependency>
      <groupId>org.junit.jupiter</groupId>
      <artifactId>junit-jupiter</artifactId>
      <version>5.13.4</version>
      <scope>test</scope>
    </dependency>
  </dependencies>
  <build>
    <plugins>
      <plugin>
        <groupId>org.apache.maven.plugins</groupId>
        <artifactId>maven-compiler-plugin</artifactId>
        <version>3.13.0</version>
      </plugin>
      <plugin>
        <groupId>org.apache.maven.plugins</groupId>
        <artifactId>maven-surefire-plugin</artifactId>
        <version>3.5.2</version>
      </plugin>
    </plugins>
  </build>
</project>
`;
  function word(value){return [value&255,value>>>8&255];}
  function dword(value){return [...word(value),...word(value>>>16)];}
  function crc32(bytes){
    let n=-1;
    for(const b of bytes){
      n^=b;
      for(let k=0;k<8;k++)n=n&1?(n>>>1)^0xedb88320:n>>>1;
    }
    return ~n;
  }
  function project(files,notes){
    const text=new TextEncoder(),parts=[],index=[];
    const entries={"pom.xml":pom,"README.txt":notes};
    for(const [name,src] of Object.entries(files)){
      if(!/^[A-Z][A-Za-z0-9_]*\.java$/.test(name))throw Error("Invalid Java file name");
      entries["src/"+(/Tests?\.java$/.test(name)?"test":"main")+"/java/"+name]=src;
    }
    let offset=0,bytes=0;
    for(const [key,value] of Object.entries(entries)){
      const name=text.encode(key),data=text.encode(value);
      const common=[...word(20),...word(2048),...word(0),...word(0),...word(33),
        ...dword(crc32(data)),...dword(data.length),...dword(data.length),...word(name.length),0,0];
      const record=Uint8Array.from([...dword(0x04034b50),...common,...name]);
      const central=Uint8Array.from([...dword(0x02014b50),...word(20),...common,
        ...word(0),...word(0),...word(0),...dword(0),...dword(offset),...name]);
      parts.push(record,data);index.push(central);
      bytes+=central.length;offset+=record.length+data.length;
    }
    const end=Uint8Array.from([...dword(0x06054b50),0,0,0,0,...word(index.length),...word(index.length),...dword(bytes),...dword(offset),0,0]);
    return new Blob([...parts,...index,end],{type:"application/zip"});
  }
  return {project};
});
