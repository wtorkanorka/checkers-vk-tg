import { BrowserRouter, Routes, Route } from "react-router-dom";
import { Layout } from "./layout";
import { AuthProvider } from "./hooks/useAuth";
import AuthGate from "./components/AuthGate";
import MainScreen from "./screens/MainScreen";
import LevelSelectScreen from "./screens/LevelSelectScreen";
import GameScreen from "./screens/GameScreen";
import ResultScreen from "./screens/ResultScreen";
import RulesScreen from "./screens/RulesScreen";
import PuzzlesScreen from "./screens/PuzzlesScreen";
import StatsScreen from "./screens/StatsScreen";
import RatingScreen from "./screens/RatingScreen";
import ReportScreen from "./screens/ReportScreen";

function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <div className="App">
          <Layout>
            <AuthGate>
              <Routes>
                <Route path="/" element={<MainScreen />} />
                <Route path="/levels" element={<LevelSelectScreen />} />
                <Route path="/game" element={<GameScreen />} />
                <Route path="/result" element={<ResultScreen />} />
                <Route path="/rules" element={<RulesScreen />} />
                <Route path="/puzzles" element={<PuzzlesScreen />} />
                <Route path="/stats" element={<StatsScreen />} />
                <Route path="/rating" element={<RatingScreen />} />
                <Route path="/report" element={<ReportScreen />} />
              </Routes>
            </AuthGate>
          </Layout>
        </div>
      </BrowserRouter>
    </AuthProvider>
  );
}

export default App;
