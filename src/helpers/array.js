// eslint-disable-next-line import/prefer-default-export
export function indexBy(items, fieldName, formatter) {
  const index = {};
  items.forEach((item) => {
    const fieldValue = item[fieldName];
    index[fieldValue] = formatter ? formatter(item) : item;
  });
  return index;
}
