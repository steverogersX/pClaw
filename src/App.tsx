import { Navigate, Route, Routes } from "react-router-dom";
import Onboarding from "@/pages/onboarding";
import Home from "@/pages/home";

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Home />} />
      <Route path="/onboarding" element={<Onboarding />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
