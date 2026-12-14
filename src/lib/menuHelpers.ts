export function formatThousandsInput(raw: string): string {
  const digits = raw.replace(/\D/g, '').replace(/^0+(?=\d)/, '');
  if (!digits) return '';
  return digits.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}

export function createNeutralMenuPlaceholder(
  category: 'makanan' | 'minuman' | 'snack'
): string {
  const label =
    category === 'minuman'
      ? 'Minuman'
      : category === 'snack'
        ? 'Camilan'
        : 'Makanan';
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="400" height="300" viewBox="0 0 400 300"><rect width="400" height="300" fill="#eef2f7"/><circle cx="200" cy="126" r="42" fill="#dbeafe"/><path d="M185 110v32m10-32v14a8 8 0 0 0 16 0v-14m0 14v18" stroke="#1e3a8a" stroke-width="4" stroke-linecap="round" fill="none"/><text x="200" y="205" text-anchor="middle" font-family="sans-serif" font-size="18" font-weight="700" fill="#475569">${label} SBC</text></svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

export function resizeMenuImageToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Gagal membaca file gambar.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Format gambar tidak valid.'));
      img.onload = () => {
        const maxWidth = 560;
        const maxHeight = 420;
        let width = img.width;
        let height = img.height;
        const scale = Math.min(maxWidth / width, maxHeight / height, 1);
        width = Math.max(1, Math.round(width * scale));
        height = Math.max(1, Math.round(height * scale));

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Browser tidak mendukung pemrosesan gambar.'));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', 0.78));
      };
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
  });
}
