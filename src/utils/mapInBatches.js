async function mapInBatches(items, mapper) {
  const results = [];
  for (let index = 0; index < items.length; index += 4) {
    const batch = items.slice(index, index + 4);
    results.push(...await Promise.all(batch.map(mapper)));
  }
  return results;
}

module.exports = { mapInBatches };
