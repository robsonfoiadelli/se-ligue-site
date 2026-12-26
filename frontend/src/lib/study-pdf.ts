export async function openStudyPdf(file: File) {
  if (file.size > 12 * 1024 * 1024) throw Error('Use um PDF de até 12 MB.');
  const data = new Uint8Array(await file.arrayBuffer());
  if (new TextDecoder().decode(data.slice(0, 5)) !== '%PDF-') throw Error('Arquivo PDF inválido.');
  const sha256 = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', data)))
    .map((n) => n.toString(16).padStart(2, '0'))
    .join('');
  const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');
  pdfjs.GlobalWorkerOptions.workerSrc = new URL(
    'assets/react/pdf.worker.min.mjs',
    location.href,
  ).href;
  const task = pdfjs.getDocument({
    data,
    useWasm: false,
    enableXfa: false,
    stopAtErrors: true,
    useSystemFonts: true,
    cMapUrl: new URL('assets/react/pdfjs/cmaps/', location.href).href,
    cMapPacked: true,
    standardFontDataUrl: new URL('assets/react/pdfjs/standard_fonts/', location.href).href,
    wasmUrl: new URL('assets/react/pdfjs/wasm/', location.href).href,
    iccUrl: new URL('assets/react/pdfjs/iccs/', location.href).href,
  });
  const pdf = await task.promise;
  if (pdf.numPages > 100) {
    await task.destroy();
    throw Error('Use um PDF de até cem páginas.');
  }
  return { pdf, sha256, destroy: () => task.destroy() };
}
export async function extractStudyPdf(
  file: File,
  onProgress: (n: number) => void,
  signal?: AbortSignal,
) {
  const { pdf, sha256, destroy } = await openStudyPdf(file),
    pages: string[] = [];
  let total = 0;
  try {
    for (let n = 1; n <= pdf.numPages; n++) {
      if (signal?.aborted) throw new DOMException('Importação cancelada.', 'AbortError');
      const page = await pdf.getPage(n),
        text = await page.getTextContent();
      const result = text.items
        .map((item: any) =>
          typeof item.str === 'string' ? item.str + (item.hasEOL ? '\n' : ' ') : '',
        )
        .join('');
      total += result.length;
      if (total > 500000) throw Error('O texto excede o tamanho do lote. Divida o PDF.');
      pages.push(result);
      page.cleanup();
      onProgress(n / pdf.numPages);
    }
    return { filename: file.name, sha256, pages };
  } finally {
    await destroy();
  }
}
