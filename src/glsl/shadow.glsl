uniform mat4 sunProjection;
uniform sampler2D sunDepth;
float sunlight(vec3 wp){
 vec3 q=(sunProjection*vec4(wp,1.)).xyz*.5+.5;
 if(max(abs(q.x-.5),abs(q.y-.5))>.495)return 1.;
 float s=0.;
 for(int i=0;i<8;i++){
  float a=float(i)*2.4;
  vec2 offset=vec2(cos(a),sin(a))*(.00058+.00014*float(i));
  float blocker=textureLod(sunDepth,q.xy+offset,0.).x;
  s+=smoothstep(-.0011,.0011,blocker+.0012-q.z);
 }
 return s*.125;
}
