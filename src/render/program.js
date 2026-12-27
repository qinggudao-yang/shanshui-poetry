// Queue related links together. Querying COMPILE_STATUS for each shader
// would serialize them. KHR lets the render loop check without waiting.
/** @param {GL} gl */
export function createProgramLoader(gl) {
  const parallel = gl.getExtension('KHR_parallel_shader_compile');
  return /** @template T @param {string} vertex @param {string} fragment @param {(gl:GL, program:WebGLProgram)=>T} setup */ (vertex, fragment, setup) => {
    const program = gl.createProgram();
    for (const [type, source] of /** @type {[number,string][]} */ ([
      [gl.VERTEX_SHADER, vertex],
      [gl.FRAGMENT_SHADER, fragment],
    ])) {
      const shader = gl.createShader(type);
      if (!shader) throw Error('WebGL shader allocation failed');
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      gl.attachShader(program, shader);
      gl.deleteShader(shader);
    }
    gl.linkProgram(program);
    /** @type {T|null|undefined} */
    let pass;
    return () => {
      if (pass !== undefined) return pass;
      if (parallel && !gl.getProgramParameter(program, parallel.COMPLETION_STATUS_KHR)) return;
      if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
        const details = (gl.getAttachedShaders(program) ?? []).map((shader) => gl.getShaderInfoLog(shader));
        console.warn('WebGL shader', gl.getProgramInfoLog(program), ...details);
        gl.deleteProgram(program);
        pass = null;
      } else pass = setup(gl, program);
      return pass;
    };
  };
}
