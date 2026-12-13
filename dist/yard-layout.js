function yard(back) {
  const front = 8,
    length = front - back;
  return {
    left: -6,
    right: 6,
    back,
    front,
    length,
    center: (back + front) / 2,
    rows: length * 2 + 1,
  };
}

export const longYard = yard(-12);
export const battleYard = yard(-14);
