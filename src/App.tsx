import { BrowserRouter, Route, Routes } from "react-router-dom";
import { Layout } from "./layout";

function App() {
  return (
    <BrowserRouter>
      <div className="App">
        <Layout>
          <Routes></Routes>
        </Layout>
      </div>
    </BrowserRouter>
  );
}

export default App;
