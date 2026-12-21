export const debounce = <A extends unknown[]>(fn: (...args: A) => void, wait: number) => {
  let timeout: ReturnType<typeof setTimeout> | undefined;
  return (...args: A) => {
    clearTimeout(timeout);
    timeout = setTimeout(() => fn(...args), wait);
  };
};
