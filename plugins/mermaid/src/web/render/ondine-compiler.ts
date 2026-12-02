export type OndineOptions = {
  idPrefix: string;
  fontSize: number;
  maxWidth?: number;
};

type Compiler = {
  render: (source: string, options: OndineOptions) => { svg: string };
};

let compiler: Promise<Compiler> | null = null;

function decodeBase64(base64: string): Uint8Array<ArrayBuffer> {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

// The compiler is ~1.5 MB of WebAssembly, so it loads with the first diagram.
// Compiling it ahead keeps the browser from compiling it on the main thread.
async function loadCompiler(): Promise<Compiler> {
  const [{ create }, { wasm }] = await Promise.all([
    import("ondine/compiler/wasm"),
    import("ondine/compiler/wasm/all"),
  ]);
  const all = await WebAssembly.compile(decodeBase64(wasm));
  return create({ modules: { all } });
}

export async function renderWithOndine(
  source: string,
  options: OndineOptions,
): Promise<string> {
  compiler ??= loadCompiler().catch((error: unknown) => {
    compiler = null;
    throw error;
  });
  return (await compiler).render(source, options).svg;
}
