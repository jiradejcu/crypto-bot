// eslint-disable-next-line import/prefer-default-export
export function indexBy(items, fieldName, formatter) {
  const index = {};
  items.forEach((item) => {
    const fieldValue = item[fieldName];
    index[fieldValue] = formatter ? formatter(item) : item;
  });
  return index;
}

export function intersect(arr1, arr2) {
  const set1 = new Set(arr1);
  const set2 = new Set(arr2);

  const intersect = new Set([...set1].filter((item) => set2.has(item)));
  return [...intersect];
}
