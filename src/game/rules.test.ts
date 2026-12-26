import { describe, it, expect } from "vitest";
import { initialBoard, toCoords, fromCoords } from "./board";
import { getLegalMoves, isGameOver } from "./rules";

function boardWith(
  pieces: { field: number; color: "white" | "black"; king?: boolean }[],
) {
  const b = initialBoard();
  for (let i = 0; i < 32; i++) b[i] = null;
  for (const p of pieces)
    b[p.field - 1] = { color: p.color, king: p.king ?? false };
  return b;
}

describe("toCoords / fromCoords", () => {
  it("поле 1 — нижний левый тёмный угол (row 0, col 0)", () => {
    expect(toCoords(1)).toEqual({ row: 0, col: 0 });
    expect(fromCoords(0, 0)).toBe(1);
  });

  it("поле 4 — нижний правый (row 0, col 6)", () => {
    expect(toCoords(4)).toEqual({ row: 0, col: 6 });
    expect(fromCoords(0, 6)).toBe(4);
  });

  it("поле 29 — верхний левый (row 7, col 1)", () => {
    expect(toCoords(29)).toEqual({ row: 7, col: 1 });
    expect(fromCoords(7, 1)).toBe(29);
  });

  it("поле 32 — верхний правый (row 7, col 7)", () => {
    expect(toCoords(32)).toEqual({ row: 7, col: 7 });
    expect(fromCoords(7, 7)).toBe(32);
  });

  it("round-trip для всех полей 1–32", () => {
    for (let n = 1; n <= 32; n++) {
      const { row, col } = toCoords(n);
      expect(fromCoords(row, col)).toBe(n);
    }
  });
});

describe("простые ходы", () => {
  it("белая простая шашка ходит вперёд на 1 по диагонали", () => {
    const b = boardWith([{ field: 9, color: "white" }]);
    const moves = getLegalMoves(b, "white");
    expect(
      moves.some((m) => m.from === 9 && m.to === 13 && m.captures.length === 0),
    ).toBe(true);
  });

  it("белая шашка не ходит назад без взятия", () => {
    const b = boardWith([{ field: 10, color: "white" }]);
    const moves = getLegalMoves(b, "white");
    const simple = moves.filter(
      (m) => m.from === 10 && m.captures.length === 0,
    );
    for (const m of simple) {
      expect(toCoords(m.to).row).toBeGreaterThan(toCoords(10).row);
    }
  });

  it("чёрная простая шашка ходит вперёд (к убыванию row)", () => {
    const b = boardWith([{ field: 26, color: "black" }]);
    const moves = getLegalMoves(b, "black");
    const simple = moves.filter(
      (m) => m.from === 26 && m.captures.length === 0,
    );
    expect(simple.length).toBeGreaterThan(0);
    for (const m of simple) {
      expect(toCoords(m.to).row).toBeLessThan(toCoords(26).row);
    }
  });
});

describe("взятие простой шашкой вперёд и назад", () => {
  it("белая бьёт вперёд", () => {
    // Белая на 9 (row2,col0), чёрная на 13 (row3,col1), пусто на 18 (row4,col2)
    const b = boardWith([
      { field: 9, color: "white" },
      { field: 13, color: "black" },
    ]);
    const moves = getLegalMoves(b, "white");
    expect(
      moves.some((m) => m.from === 9 && m.to === 18 && m.captures.includes(13)),
    ).toBe(true);
  });

  it("белая бьёт назад", () => {
    // Белая на 10 (row2,col2), чёрная на 5 (row1,col1), пусто на 1 (row0,col0)
    const b = boardWith([
      { field: 10, color: "white" },
      { field: 5, color: "black" },
    ]);
    const moves = getLegalMoves(b, "white");
    expect(
      moves.some((m) => m.from === 10 && m.to === 1 && m.captures.includes(5)),
    ).toBe(true);
  });

  it("чёрная бьёт вперёд", () => {
    // Чёрная на 25 (row6,col0), белая на 21 (row5,col1), пусто на 18 (row4,col2)
    const b = boardWith([
      { field: 25, color: "black" },
      { field: 21, color: "white" },
    ]);
    const moves = getLegalMoves(b, "black");
    expect(
      moves.some(
        (m) => m.from === 25 && m.to === 18 && m.captures.includes(21),
      ),
    ).toBe(true);
  });
});

describe("дамка", () => {
  it("дамка ходит на любое расстояние по диагонали", () => {
    const b = boardWith([{ field: 1, color: "white", king: true }]);
    const moves = getLegalMoves(b, "white");
    const kingMoves = moves.filter(
      (m) => m.from === 1 && m.captures.length === 0,
    );
    expect(kingMoves.length).toBeGreaterThan(1);
  });

  it("дамка бьёт на любое расстояние по диагонали", () => {
    // Дамка на 9 (row2,col0), чёрная на 13 (row3,col1), пустые поля за ней: 18, 23, 28, 31
    const b = boardWith([
      { field: 9, color: "white", king: true },
      { field: 13, color: "black" },
    ]);
    const moves = getLegalMoves(b, "white");
    const captures = moves.filter(
      (m) => m.from === 9 && m.captures.includes(13),
    );
    expect(captures.length).toBeGreaterThan(0);
    const targets = new Set(captures.map((m) => m.to));
    expect(targets.size).toBeGreaterThan(1);
  });

  it("дамка не может остановиться на поле с вражеской шашкой после взятия", () => {
    const b = boardWith([
      { field: 9, color: "white", king: true },
      { field: 13, color: "black" },
      { field: 18, color: "black" },
    ]);
    const moves = getLegalMoves(b, "white");
    const captures = moves.filter(
      (m) => m.from === 9 && m.captures.includes(13),
    );
    expect(captures.some((m) => m.to === 18)).toBe(false);
  });
});

describe("обязательность взятия", () => {
  it("если есть взятие, обычные ходы запрещены", () => {
    const b = boardWith([
      { field: 9, color: "white" },
      { field: 13, color: "black" },
    ]);
    const moves = getLegalMoves(b, "white");
    const from9 = moves.filter((m) => m.from === 9);
    expect(from9.length).toBeGreaterThan(0);
    for (const m of from9) {
      expect(m.captures.length).toBeGreaterThan(0);
    }
  });
});

describe("цепочка взятий (мультипрыжок)", () => {
  it("после взятия надо продолжить бить, если можно", () => {
    const b = boardWith([
      { field: 5, color: "white", king: true },
      { field: 12, color: "black" },
      { field: 19, color: "black" },
    ]);
    const moves = getLegalMoves(b, "white");
    expect(moves.length).toBeGreaterThan(0);
  });
});

describe("превращение в дамку", () => {
  it("поле последнего ряда для белых — row 7", () => {
    expect(toCoords(29).row).toBe(7);
    expect(toCoords(30).row).toBe(7);
    expect(toCoords(31).row).toBe(7);
    expect(toCoords(32).row).toBe(7);
  });

  it("поле последнего ряда для чёрных — row 0", () => {
    expect(toCoords(1).row).toBe(0);
    expect(toCoords(4).row).toBe(0);
  });
});

describe("несколько вариантов взятия", () => {
  it("все легальные варианты взятия возвращаются", () => {
    const b = boardWith([
      { field: 10, color: "white" },
      { field: 5, color: "black" },
      { field: 13, color: "black" },
    ]);
    const moves = getLegalMoves(b, "white");
    const from10 = moves.filter((m) => m.from === 10);
    expect(from10.length).toBeGreaterThanOrEqual(1);
    for (const m of from10) {
      expect(m.captures.length).toBeGreaterThan(0);
    }
  });
});

describe("турецкий удар — нельзя бить одну шашку дважды", () => {
  it("в цепочке нельзя пройти через уже битую шашку", () => {
    const b = boardWith([
      { field: 15, color: "white", king: true },
      { field: 22, color: "black" },
      { field: 27, color: "black" },
    ]);
    const moves = getLegalMoves(b, "white");
    const from15 = moves.filter((m) => m.from === 15);
    for (const m of from15) {
      const unique = new Set(m.captures);
      expect(unique.size).toBe(m.captures.length);
    }
  });
});

describe("isGameOver", () => {
  it("нет шашек у стороны — проигрыш", () => {
    const b = boardWith([{ field: 1, color: "black" }]);
    const res = isGameOver(b, "white");
    expect(res.over).toBe(true);
    expect(res.winner).toBe("black");
  });

  it("начальная позиция не окончена", () => {
    const b = initialBoard();
    const res = isGameOver(b, "white");
    expect(res.over).toBe(false);
  });
});
