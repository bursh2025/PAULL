// The depth profile is calibrated to baker.webp (2172 × 724). The local
// horizontal axis runs from either wrist toward the centre of the pastry.
const pastryVertex = `
precision highp float;
attribute vec2 aPoint;
uniform vec4 uView;
uniform vec4 uPose;
uniform float uSide;
varying vec2 vUV;
varying float vLight;
void main(){
 float x=aPoint.x;
 float y=aPoint.y - 357.;
 float t=y/170.;
 float handed=uSide;
 vUV=vec2(mix(x/2172.,1.-x/2172.,step(0.,handed)),aPoint.y/724.);
 float pivot=1000.;
 // Rounded shell, a recessed cut face and a thumb nearer the lens.
 float dome=sqrt(max(0.,1.-t*t));
 float rim=mix(988.,handed<0.?866.:892.,dome) - 16.*t;
 float across=clamp(1.-(rim-x)/310.,0.,1.);
 float zShell=(pivot-rim)*sin(across*1.570796)/tan(.67);
 vec2 grip=vec2((x-677.)/145.,(y-28.)/82.);
 float zHand=54.*exp(-dot(grip,grip))+22.*sin(clamp(x/595.,0.,1.)*3.14);
 float core=smoothstep(rim-8.,rim+10.,x);
 float z=mix(zShell+zHand*(1.-smoothstep(735.,850.,x)),(pivot-x)/tan(.67),core);
 // Rigid rotations around the vertical axis and then the wrist axis.
 float yaw=uPose.x;
 float angle=uPose.y;
 float px=(x-pivot)*cos(yaw)+z*sin(yaw);
 // Small relief along the fracture catches side light before the centre opens.
 float ragged=sin(y*.19)*.85+sin(y*.09)*1.45;
 px+=ragged*smoothstep(803.,880.,x)*smoothstep(.0,.44,yaw);
 float pz=z*cos(yaw)-(x-pivot)*sin(yaw);
 float py=y+uPose.w;
 vec2 plane=mat2(cos(angle),sin(angle),-sin(angle),cos(angle))*vec2(px,py);
 plane.x=-handed*(plane.x-uPose.z);
 vec2 screen=plane*uView.xy+uView.zw;
 gl_Position=vec4(screen,-pz/1300.,1.);
 float closed=smoothstep(.04,.67,yaw);
 float contact=exp(-abs(plane.x)*.02);
 vLight=(1.-.26*core*closed-.17*contact*closed)*
          (.67+.38*smoothstep(300.,810.,x))*(1.-.11*max(0.,t));
}
`
const pastryFragment = `
precision mediump float;
uniform sampler2D uImage;
varying vec2 vUV;
varying float vLight;
void main(){
 vec4 texel=texture2D(uImage,vUV);
 float alpha=smoothstep(.52,.89,texel.a);
 if(alpha<.02)discard;
 vec3 rgb=texel.rgb*vec3(1.,.945,.84)*vLight;
 gl_FragColor=vec4(rgb*alpha,alpha);
}
`
// Each flake is launched once, parametrised by the fracture time. Reversing
// scroll follows exactly the same ballistic paths and rotations.
const flakeVertex = `
precision highp float;
attribute vec4 aPoint;
uniform vec4 uView;
uniform float uTime;
uniform float uSize;
varying vec4 vState;
void main(){
 float birth=aPoint.x;
 float t=max(0.,uTime-birth);
 float r=aPoint.w;
 float size=1.3+12.*pow(r,3.);
 float speed=aPoint.y;
 float height=aPoint.z;
 float x=speed*(t+.016)*536.+sign(speed)*70.*(birth-.4);
 float y=height*147.+(sin(r*869.)*350.-200.)*t+1760.*t*t;
 float spin=r*583.+t*speed*27.;
 vec2 point=vec2(x,y);
 gl_Position=vec4(point*uView.xy+uView.zw,0.,1.);
 gl_PointSize=clamp(size*uSize,1.5,35.);
 vState=vec4(cos(spin),sin(spin),r,smoothstep(0.,.019,t)*(1.-smoothstep(.39,.60,t)));
}
`
const flakeFragment = `
precision mediump float;
varying vec4 vState;
void main(){
 vec2 p=gl_PointCoord-.5;
 float c=vState.x;
 float s=vState.y;
 p=mat2(c,s,-s,c)*p;
 p.y*=1.24+abs(s)*1.8;
 float r=length(p)+.1*sin(19.*p.y+vState.z*33.)+.04*cos(26.*p.x);
 float alpha=(1.-smoothstep(.29,.48,r))*vState.w;
 vec3 color=mix(vec3(.64,.26,.045),vec3(1.,.85,.49),clamp(.65+.31*s-p.y,0.,1.));
 gl_FragColor=vec4(color*alpha,alpha);
}
`
export function smooth(start: number, end: number, v: number) {
  const x = Math.min(1, Math.max(0, (v - start) / (end - start)))
  return x * x * (3 - 2 * x)
}

export function createBaker(canvas: HTMLCanvasElement, image: HTMLImageElement) {
  const gl = canvas.getContext('webgl', { alpha: true, antialias: false, preserveDrawingBuffer: false })
  if (!gl) throw Error('WebGL unavailable')
  const dispose: (() => void)[] = []
  function program(vs: string, fs: string, data: Float32Array, stride: number) {
    const shaderProgram = gl!.createProgram()!
    for (const [type, src] of [
      [gl!.VERTEX_SHADER, vs],
      [gl!.FRAGMENT_SHADER, fs],
    ] as const) {
      const shader = gl!.createShader(type)!
      gl!.shaderSource(shader, src)
      gl!.compileShader(shader)
      if (!gl!.getShaderParameter(shader, gl!.COMPILE_STATUS))
        throw Error(gl!.getShaderInfoLog(shader) || 'Shader error')
      gl!.attachShader(shaderProgram, shader)
      gl!.deleteShader(shader)
    }
    gl!.bindAttribLocation(shaderProgram, 0, 'aPoint')
    gl!.linkProgram(shaderProgram)
    if (!gl!.getProgramParameter(shaderProgram, gl!.LINK_STATUS)) throw Error('Program unavailable')
    const buffer = gl!.createBuffer()
    gl!.bindBuffer(gl!.ARRAY_BUFFER, buffer)
    gl!.bufferData(gl!.ARRAY_BUFFER, data, gl!.STATIC_DRAW)
    dispose.push(() => {
      gl!.deleteBuffer(buffer)
      gl!.deleteProgram(shaderProgram)
    })
    const uniform = (name: string) => gl!.getUniformLocation(shaderProgram, name)
    const view = uniform('uView')
    return {
      uniform,
      bind(x: number, y: number, offset: number) {
        gl!.useProgram(shaderProgram)
        gl!.bindBuffer(gl!.ARRAY_BUFFER, buffer)
        gl!.vertexAttribPointer(0, stride, gl!.FLOAT, false, 0, 0)
        gl!.uniform4f(view, x, -y, 0, offset)
      },
    }
  }
  const grid: number[] = []
  // Triangle strips with degenerate connectors between adjacent rows.
  for (let row = 0; row < 90; row++) {
    const y = 144 + row * 5
    grid.push(0, y)
    for (let col = 0; col <= 181; col++) grid.push(col * 6, y, col * 6, y + 5)
    grid.push(1086, y + 5)
  }
  const crust = program(pastryVertex, pastryFragment, new Float32Array(grid), 2)
  const pose = crust.uniform('uPose'),
    side = crust.uniform('uSide')
  let seed = 909
  const random = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
  const grains = new Float32Array(196 * 4)
  for (let i = 0; i < grains.length; i += 4) {
    const h = random() * 2 - 1
    grains.set([0.424 + 0.075 * h + random() * 0.23, random() * 2 - 1, h, random()], i)
  }
  const flakes = program(flakeVertex, flakeFragment, grains, 4)
  const time = flakes.uniform('uTime'),
    size = flakes.uniform('uSize')
  const texture = gl.createTexture()
  gl.bindTexture(gl.TEXTURE_2D, texture)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image)
  if (gl.getError() !== gl.NO_ERROR) throw Error('Texture unavailable')
  gl.enableVertexAttribArray(0)
  gl.enable(gl.BLEND)
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
  return {
    destroy() {
      dispose.forEach((fn) => fn())
      gl.deleteTexture(texture)
    },
    draw(p: number, center: number, width: number) {
      const scale = canvas.width / width
      const x = 2 / width,
        y = (2 * scale) / canvas.height
      const offset = 1 - 2 * center
      gl.viewport(0, 0, canvas.width, canvas.height)
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT)
      gl.enable(gl.DEPTH_TEST)
      crust.bind(x, y, offset)
      const lift = smooth(0.08, 0.38, p),
        tear = smooth(0.39, 0.81, p),
        turn = smooth(0.34, 0.84, p)
      const pull = -8 + 25 * smooth(0.33, 0.56, p) + 102 * smooth(0.49, 0.89, p)
      const tilt = 0.118 * smooth(0.33, 0.56, p) - 0.06 * smooth(0.63, 0.94, p)
      for (const hand of [-1, 1]) {
        gl.uniform1f(side, hand)
        gl.uniform4f(
          pose,
          0.67 * (1 - turn),
          -tilt + hand * 0.025 * lift,
          pull,
          -14 * lift + hand * (tear * 33 - 1),
        )
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, grid.length / 2)
      }
      gl.disable(gl.DEPTH_TEST)
      if (p > 0.346) {
        flakes.bind(x, y, offset)
        gl.uniform1f(size, scale)
        gl.uniform1f(time, p)
        gl.drawArrays(gl.POINTS, 0, grains.length / 4)
      }
    },
  }
}
