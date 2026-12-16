import * as T from 'three'

const primary=['#0d2325','#f6f6ff','#fff0c8','#fff6d9','#432006'].map(c=>new T.Color(c))
const rim=['#d6a248','#eaca89','#e44d20','#eed298','#ffc753'].map(c=>new T.Color(c))
const shadow=['#3a2a0e','#1b153c','#35110e','#151024','#4b1502'].map(c=>new T.Color(c))
export function colorInk(material:T.ShaderMaterial,phase:number){
  const index=Math.floor(phase)%5, blend=phase-Math.floor(phase)
  for(const [key,swatches] of [['core',primary],['border',rim],['shadowInk',shadow]] as const){
    const a=swatches[index],b=swatches[(index+1)%5]
    // Interpolate density in optical (roughly perceptual) space.
    material.uniforms[key].value.setRGB(
      ((1-blend)*Math.sqrt(a.r)+blend*Math.sqrt(b.r))**2,
      ((1-blend)*Math.sqrt(a.g)+blend*Math.sqrt(b.g))**2,
      ((1-blend)*Math.sqrt(a.b)+blend*Math.sqrt(b.b))**2)
  }
  material.uniforms.ascend.value=Math.max(0,1-Math.abs(phase-4))
}

export function inkMaterial(){
  return new T.ShaderMaterial({
    side:T.DoubleSide, forceSinglePass:true, transparent:true, depthWrite:false, depthTest:false,
    uniforms:{
      core:{value:primary[0].clone()}, border:{value:rim[0].clone()},
      shadowInk:{value:shadow[0].clone()}, ascend:{value:0},
      stopTime:{value:1e15}, sweepTime:{value:-1}, sweepWidth:{value:70},
      printMode:{value:false},echo:{value:false}
    },
    vertexShader:`
      attribute vec4 deposit, fiber;
      varying vec4 ink, hair;
      void main(){
        ink=deposit; hair=fiber;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }
    `,
    fragmentShader:`
      varying vec4 ink,hair;
      uniform vec3 core,border,shadowInk;
      uniform float stopTime,sweepTime,sweepWidth,ascend;
      uniform bool printMode,echo;

      float hash(vec2 p){
        vec3 p3=fract(p.xyx*vec3(.1031,.1030,.0973));
        p3+=dot(p3,p3.yzx+33.33);
        return fract((p3.x+p3.y)*p3.z);
      }
      float smoothGrain(vec2 p){
        vec2 i=floor(p),f=fract(p);
        f=f*f*(3.-2.*f);
        return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),
                   mix(hash(i+vec2(0.,1.)),hash(i+1.),f.x),f.y);
      }
      void main(){
        if(hair.x>stopTime) discard;
        float q=ink.y, edge=abs(q), dry=ink.z;
        float grain=ink.x+hair.w;
        float pigment=hair.z;
        vec3 color=core, foil=border;
        float g=ascend;
        if(pigment>.5){
          g=0.;
          if(pigment<1.5) color=vec3(.008,.011,.017);
          else if(pigment<2.5){ color=vec3(.72,.34,.056); foil=vec3(1.6,.98,.28); g=1.; }
          else if(pigment<3.5){ color=vec3(.51,.022,.008); foil=vec3(1.,.52,.095); }
          else color=vec3(1.,.96,.79);
        }
        vec2 p=vec2(grain,q*15.+hair.w);
        float tooth=hash(floor(p*vec2(2.,1.5)));
        float load=smoothGrain(p*vec2(.087,.42));
        float gleam=0., alpha;
        float aa=clamp(fwidth(q)*.47,.008,.6);
        if(hair.y<0.){
          float wobble=(load-.5)*.1+(tooth-.5)*.049;
          float contour=edge+wobble;
          float coverage=1.-smoothstep(.925-aa,.98+aa,contour);
          // A dry belly breaks along its axis. Changes of pressure and direction
          // recharge the wash, while a few separate hairs continue uninterrupted.
          float strata=smoothGrain(vec2(grain*.038,p.y*1.72));
          float skips=smoothstep(.28,.76,dry)*smoothstep(.51,.8,
              strata+.18*load+.15*edge+.08*(tooth-.5));
          float layer=coverage*(1.-.94*skips);
          float gold=(1.-smoothstep(.01,.065+aa,abs(contour-.94))) *
               smoothstep(.22,.82,load+.3*tooth);
          float glint=smoothstep(.91,.98,tooth)*smoothstep(.55,.78,load);
          gleam=clamp(gold*.95+glint*.8+smoothstep(.59,.91,strata)*.58*g,0.,1.);
          color*=.71+.35*strata+.26*load+.1*tooth;
          color=mix(color,foil*(1.+tooth*.39),gleam);
          float rim=(1.-smoothstep(1.05,1.3+aa,contour))*smoothstep(.68,.99,contour);
          float glow=(1.-smoothstep(.98,1.79,contour))*.23;
          float rimWeight=(1.-coverage)*rim;
          float light=smoothstep(.12,.49,dot(color,vec3(.23,.68,.09)));
          color=mix(color,mix(foil,shadowInk,light),rimWeight);
          color=mix(color,foil,smoothstep(1.26,1.76,contour)*(1.-.85*light));
          color=mix(color,shadowInk,light*smoothstep(.81,1.01,contour)*.81);
          alpha=clamp(layer*.995+(1.-coverage)*(glow+rim*(.57+.47*light)),0.,1.);
        }else{
          float coverage=1.-smoothstep(.54-aa,1.+aa,edge);
          alpha=coverage*ink.w*(.44+.45*load+.11*tooth);
          gleam=smoothstep(.89,.99,hair.y)*load*.59+g*load*.25;
          color=mix(color*(.6+.65*load),foil,gleam);
        }
        if(sweepTime>=0.){
          float t=(sweepTime-hair.x)/sweepWidth;
          float band=exp(-t*t*1.6);
          vec3 light=vec3(2.45,1.35,.38);
          color=mix(color,light,band*.91)+vec3(.19,.084,.018)*smoothstep(-1.,.25,t);
        }
        if(echo) alpha*=.67;
        if(alpha<.004) discard;
        if(printMode) color=sRGBTransferOETF(vec4(color,1.)).rgb;
        gl_FragColor=vec4(color,alpha);
      }
    `
  })
}

