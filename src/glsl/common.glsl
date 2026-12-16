uniform sampler2D noiseMap,field;
uniform vec2 tip;
uniform vec3 ink,stone,moss,fog,gold,light,water,sky,cloud,accent;
uniform float time,aspect,energy,flare,mist,gild,phase,clouds,scattering,flow,night,chaos,abyss,pulse,density,quality,size,explore;
float n(vec2 p){return texture2D(noiseMap,p/256.).x;}
float fb(vec2 p){
 mat2 m=mat2(1.71,1.14,-1.14,1.71);
 return .55*n(p)+.26*n(m*p)+.13*n(m*m*p)+.06*n(m*m*m*p);
}
float sat(float x){return clamp(x,0.,1.);}
mat2 rot(float a){float c=cos(a),s=sin(a);return mat2(c,s,-s,c);}
float gauss(float x){return exp(-x*x);}
vec2 drift(vec2 uv){
 vec2 d=vec2(.009);
 return vec2(texture2D(field,uv+d.xy*vec2(1,0)).x-texture2D(field,uv-d.xy*vec2(1,0)).x,
 texture2D(field,uv+d*vec2(0,1)).x-texture2D(field,uv-d*vec2(0,1)).x)*.062;
}
