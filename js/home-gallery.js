// Keep every image in the shuffle while separating shots from the same project.
export function galleryOrder(images) {
  const remaining = images.slice();
  const counts = new Map();
  for (const { href } of images) counts.set(href, (counts.get(href) || 0) + 1);
  const order = [];
  while (remaining.length) {
    // A majority project needs every other slot, starting with this one.
    const majority = [...counts].find(([, n]) => n > remaining.length / 2)?.[0];
    const previous = order.at(-1)?.href;
    const choices = remaining.filter(({ href }) => href !== previous && (!majority || href === majority));
    if (!choices.length) throw new Error('Too many slides from one project');
    const slide = choices[Math.floor(Math.random() * choices.length)];
    order.push(slide);
    remaining.splice(remaining.indexOf(slide), 1);
    counts.set(slide.href, counts.get(slide.href) - 1);
  }
  const first = order.shift();
  // If the ends match, put the last image next to Mango instead. The original
  // second image is guaranteed to be a different project from the first.
  if (order.at(-1)?.href === first.href) order.reverse();
  const mango = { title: 'Mango Studios', href: '/mangostudios/', embed: '/mangostudios/?embed' };
  return [first, mango, ...order];
}
