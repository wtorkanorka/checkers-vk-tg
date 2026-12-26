import { useEffect, useCallback, useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { webApp, getSafeAreaCss } from '../telegram/webApp';
import puzzles from '../game/puzzles.json';
import { getLegalMoves } from '../game/rules';
import Board from '../components/Board';

interface Puzzle {
  id: string;
  fen: string;
  solution: { from: number; to: number }[];
  hint: string;
}

function parseFen(fen: string) {
  const b = Array(32).fill(null);
  const [sidePart, whitePart, blackPart] = fen.split(':');
  const side = sidePart === 'W' ? 'white' : 'black';

  const parseList = (list?: string, color: 'white' | 'black' = 'white') => {
    if (!list) return;
    const prefix = color === 'white' ? 'W' : 'B';
    for (const token of list.split(',')) {
      if (!token) continue;
      const clean = token.startsWith(prefix) ? token.slice(1) : token;
      const king = clean.startsWith('K');
      const num = parseInt(clean.replace(/\D/g, ''), 10);
      if (num >= 1 && num <= 32) {
        b[num - 1] = { color, king };
      }
    }
  };

  parseList(whitePart, 'white');
  parseList(blackPart, 'black');

  return { board: b, side };
}

export default function PuzzlesScreen() {
  const navigate = useNavigate();
  const [currentIndex, setCurrentIndex] = useState(0);
  const [showResult, setShowResult] = useState<boolean | null>(null);
  const [selectedField, setSelectedField] = useState<number | null>(null);

  const puzzle = puzzles[currentIndex] as Puzzle;
  const { board, side } = useMemo(() => parseFen(puzzle.fen), [puzzle.fen]);
  const legalMoves = useMemo(
    () => getLegalMoves(board, side as 'white' | 'black'),
    [board, side],
  );
  const highlightMoves = useMemo(
    () =>
      selectedField === null
        ? []
        : legalMoves.filter((m) => m.from === selectedField),
    [selectedField, legalMoves],
  );

  useEffect(() => {
    webApp.init();
    webApp.showBackButton(true, () => navigate('/'));
  }, [navigate]);

  const handleSquareClick = useCallback(
    (field: number) => {
      if (showResult !== null) return;
      if (selectedField !== null) {
        const move = legalMoves.find(
          (m) => m.from === selectedField && m.to === field,
        );
        if (move) {
          const correctSolution = puzzle.solution[0];
          const isCorrect =
            move.from === correctSolution.from && move.to === correctSolution.to;
          setShowResult(isCorrect);
        } else {
          const cell = board[field - 1];
          if (cell && cell.color === side) {
            setSelectedField(field);
          } else {
            setSelectedField(null);
          }
        }
      } else {
        const cell = board[field - 1];
        if (cell && cell.color === side) {
          setSelectedField(field);
        }
      }
    },
    [board, side, selectedField, legalMoves, puzzle.solution, showResult],
  );

  const handleNext = useCallback(() => {
    setShowResult(null);
    setSelectedField(null);
    setCurrentIndex((i) => (i + 1) % puzzles.length);
  }, []);

  const handleBack = useCallback(() => navigate('/'), [navigate]);

  return (
    <div
      className="min-h-screen p-4 sm:p-6"
      style={{
        backgroundColor: 'var(--tg-theme-bg-color, #ffffff)',
        color: 'var(--tg-theme-text-color, #000000)',
        padding: getSafeAreaCss(),
      }}
    >
      <div className="w-full max-w-md sm:max-w-lg lg:max-w-xl mx-auto">
        <h1 className="text-xl font-bold mb-6">Задачи</h1>
        <div className="mb-4 text-sm">Задача {currentIndex + 1} из {puzzles.length}</div>

        <div className="bg-white rounded-xl p-6 border border-gray-200 mb-6">
          <p className="text-sm text-gray-600 mb-4">{puzzle.hint}</p>

          <Board
            board={board}
            selectedField={selectedField}
            highlightMoves={highlightMoves}
            onSquareClick={handleSquareClick}
          />
        </div>

        {showResult !== null && (
          <div
            className={`p-4 rounded-xl text-center mb-6 border ${
              showResult ? 'text-green-700 bg-green-50 border-green-200' : 'text-red-700 bg-red-50 border-red-200'
            }`}
          >
            {showResult ? (
              <>
                <h3 className="font-bold">Верно!</h3>
                <p className="text-sm">Решение принято.</p>
              </>
            ) : (
              <>
                <h3 className="font-bold">Неверно</h3>
                <p className="text-sm">Попробуйте ещё раз.</p>
              </>
            )}
          </div>
        )}

        {!showResult && (
          <button
            onClick={handleNext}
            className="w-full py-3 border border-gray-300 rounded font-medium text-sm"
            disabled={currentIndex === puzzles.length - 1}
          >
            {currentIndex === puzzles.length - 1 ? 'Завершить' : 'Следующая задача'}
          </button>
        )}

        {showResult && currentIndex < puzzles.length - 1 && (
          <button
            onClick={handleNext}
            className="w-full py-3 mb-3 bg-blue-600 text-white rounded font-medium"
          >
            Следующая задача
          </button>
        )}

        <button
          onClick={handleBack}
          className="w-full py-3 border border-gray-300 rounded font-medium"
        >
          Назад
        </button>
      </div>
    </div>
  );
}