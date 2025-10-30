/**
 * Debug Helper - Logs page structure to help identify correct selectors
 */

export function logPageStructure() {
  console.log('=== PAGE STRUCTURE DEBUG ===');
  console.log('URL:', window.location.href);
  console.log('Title:', document.title);

  // Log all headings
  console.log('\n--- HEADINGS ---');
  const headings = document.querySelectorAll('h1, h2, h3, h4, h5, h6');
  headings.forEach((h, i) => {
    console.log(`${h.tagName}: "${h.textContent?.trim().substring(0, 100)}"`);
  });

  // Log all tables
  console.log('\n--- TABLES ---');
  const tables = document.querySelectorAll('table');
  console.log(`Found ${tables.length} tables`);
  tables.forEach((table, i) => {
    const rows = table.querySelectorAll('tr');
    console.log(`Table ${i + 1}: ${rows.length} rows`);

    // Log ALL rows to understand full structure
    Array.from(rows).forEach((row: Element, rowIndex: number) => {
      const cells = row.querySelectorAll('th, td');
      const hasTh = row.querySelector('th') !== null;
      const rowClass = (row as HTMLElement).className || '';
      const cellTexts = Array.from(cells).map(c => {
        const text = c.textContent?.trim().substring(0, 50) || '';
        return `[${c.tagName}]${text}`;
      });
      console.log(`  Row ${rowIndex + 1}${hasTh ? ' (HEADER)' : ''} [class="${rowClass}"]: ${cellTexts.join(' | ')}`);
    });
  });

  // Log common class names
  console.log('\n--- COMMON CLASSES ---');
  const allElements = document.querySelectorAll('*[class]');
  const classMap = new Map<string, number>();
  allElements.forEach(el => {
    const classes = el.className.toString().split(' ');
    classes.forEach(cls => {
      if (cls) classMap.set(cls, (classMap.get(cls) || 0) + 1);
    });
  });

  // Show top 20 most common classes
  const sortedClasses = Array.from(classMap.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 20);
  sortedClasses.forEach(([cls, count]) => {
    console.log(`  .${cls}: ${count} elements`);
  });

  // Log all images
  console.log('\n--- IMAGES ---');
  const images = document.querySelectorAll('img');
  console.log(`Found ${images.length} images`);
  Array.from(images).slice(0, 5).forEach((img: HTMLImageElement, i: number) => {
    console.log(`  ${i + 1}. ${img.src} (alt: "${img.alt}")`);
  });

  console.log('\n=== END DEBUG ===\n');
}
