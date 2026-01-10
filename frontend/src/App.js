import { useState, useEffect } from "react";
import "@/App.css";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import Dashboard from "@/pages/Dashboard";
import AssetPage from "@/pages/AssetPage";
import Dividends from "@/pages/Dividends";
import History from "@/pages/History";
import Layout from "@/components/Layout";
import { Toaster } from "@/components/ui/sonner";

function App() {
  return (
    <div className="App">
      <BrowserRouter>
        <Layout>
          <Routes>
            <Route path="/" element={<Dashboard />} />
            <Route path="/renda-fixa" element={<AssetPage category="renda_fixa" title="Renda Fixa" />} />
            <Route path="/acoes" element={<AssetPage category="acoes" title="Ações" />} />
            <Route path="/fiis" element={<AssetPage category="fiis" title="FIIs" />} />
            <Route path="/etfs" element={<AssetPage category="etfs" title="ETFs" />} />
            <Route path="/criptomoedas" element={<AssetPage category="criptomoedas" title="Criptomoedas" />} />
            <Route path="/outros" element={<AssetPage category="outros" title="Outros" />} />
            <Route path="/dividendos" element={<Dividends />} />
            <Route path="/historico" element={<History />} />
          </Routes>
        </Layout>
      </BrowserRouter>
      <Toaster position="top-right" richColors />
    </div>
  );
}

export default App;