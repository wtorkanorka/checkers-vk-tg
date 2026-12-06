import { useEffect, useCallback, useState, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { useGame } from "../hooks/useGame";
import { useToast } from "../hooks/useToast";
import { useLogger } from "../hooks/useLogger";
import { webApp, getSafeAreaCss } from "../telegram/webApp";
import Board from "../components/Board";
import GameResult from "../components/GameResult";

export default function GameScreen() {
  const {
    state,
    board,
    selectedField,
    highlightMoves,
    isAiThinking,
    level,
    startGame,
    selectField,
    getHint,
    surrender,
    finishGame,
  } = useGame();
  const { show } = useToast();
  const { log, error } = useLogger();
  const navigate = useNavigate();

  const startTimeRef = useRef<number>(performance.now());
  const [showResult, setShowResult] = useState(false);
  const [started, setStarted] = useState(false);

  log('GameScreen: mounted');

  useEffect(() => {
    log('GameScreen: initializing Telegram WebApp');
    webApp.init();
    webApp.showBackButton(true, () => navigate("/"));
  }, [navigate, log]);

  // Автозапуск партии при монтировании, если ещё нет активной
  useEffect(() => {
    if (
      !started &&
      state.status === "in_progress" &&
      state.history.length === 0
    ) {
      log('GameScreen: autostarting new game');
      startGame(level).then(() => {
        setStarted(true);
        log('GameScreen: game started');
      }).catch((err) => {
        error('GameScreen: autostart failed', err instanceof Error ? err.stack : String(err));
      });
    }
  }, [started, startGame, level, state.status, state.history.length, log, error]);

  // Если игра окончена — сохранить результат и показать экран окончания
  useEffect(() => {
    if (state.status !== "in_progress" && !showResult) {
      const result =
        state.status === "white_wins"
          ? "win"
          : state.status === "black_wins"
            ? "loss"
            : "draw";
      log('GameScreen: game finished', { result, moves: state.moveNumber });
      finishGame(result).catch((err) => {
        error('GameScreen: finish game error', err instanceof Error ? err.stack : String(err));
        show(
          "Не удалось сохранить результат. Данные в офлайн-очереди.",
          "error",
        );
      });
      setShowResult(true);
    }
  }, [state.status, showResult, finishGame, show, log, error]);

  const handleSquareClick = useCallback(
    (field: number) => {
      log('GameScreen: square clicked', { field });
      selectField(field);
    },
    [selectField, log],
  );

  const handleHint = useCallback(() => {
    log('GameScreen: hint requested');
    const hint = getHint();
    if (hint) {
      selectField(hint.from);
    }
  }, [getHint, selectField, log]);

  const handleSurrender = useCallback(async () => {
    try {
      log('GameScreen: surrender initiated');
      await surrender();
      log('GameScreen: surrender succeeded');
    } catch (err) {
      error('GameScreen: surrender error', err instanceof Error ? err.stack : String(err));
      show("Не удалось сдаться. Попробуйте ещё раз.", "error");
    }
  }, [surrender, show, log, error]);

  const handlePlayAgain = useCallback(async () => {
    setShowResult(false);
    try {
      log('GameScreen: play again initiated');
      await startGame(level);
      log('GameScreen: new game started');
    } catch (err) {
      error('GameScreen: start game error', err instanceof Error ? err.stack : String(err));
      show("Не удалось начать новую игру.", "error");
    }
  }, [startGame, level, show, log, error]);

  const handleMenu = useCallback(() => {
    log('GameScreen: navigate to menu');
    setShowResult(false);
    navigate("/");
  }, [navigate, log]);

  const sideText =
    state.sideToMove === "white"
      ? "Ваш ход (белые)"
      : "Ход компьютера (чёрные)";

  return (
    <div
      className="min-h-screen p-4 sm:p-6"
      style={{
        backgroundColor: "var(--tg-theme-bg-color, #ffffff)",
        color: "var(--tg-theme-text-color, #000000)",
        padding: getSafeAreaCss(),
      }}
    >
      <div className="w-full max-w-md sm:max-w-lg lg:max-w-xl mx-auto">
        <h1 className="text-lg font-bold mb-2">Русские шашки</h1>
        <div className="text-sm mb-4">
          {sideText}
          {isAiThinking ? " — думает…" : ""}
        </div>

        <Board
          board={board}
          selectedField={selectedField}
          highlightMoves={highlightMoves}
          onSquareClick={handleSquareClick}
        />

        <div className="mt-4 grid grid-cols-3 gap-2">
          <button
            onClick={handleHint}
            disabled={isAiThinking}
            className="py-2 border border-gray-300 rounded text-sm font-medium disabled:opacity-50"
          >
            Подсказка
          </button>
          <button
            onClick={handleSurrender}
            disabled={isAiThinking}
            className="py-2 border border-red-300 text-red-700 rounded text-sm font-medium disabled:opacity-50"
          >
            Сдаться
          </button>
          <button
            onClick={() => navigate("/")}
            className="py-2 border border-gray-300 rounded text-sm font-medium"
          >
            В меню
          </button>
        </div>

        {showResult && (
          <GameResult
            result={
              state.status === "white_wins"
                ? "win"
                : state.status === "black_wins"
                  ? "loss"
                  : "draw"
            }
            movesCount={state.moveNumber}
            durationSec={Math.floor(
              (performance.now() - startTimeRef.current) / 1000,
            )}
            onPlayAgain={handlePlayAgain}
            onMenu={handleMenu}
          />
        )}
      </div>
    </div>
  );
}
