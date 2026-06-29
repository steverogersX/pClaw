import { Navigate, Route, Routes } from "react-router-dom";
import Onboarding from "@/pages/onboarding";
import ChatHome from "@/pages/chat-home";
import ChatConversation from "@/pages/chat-conversation";
import Settings from "@/pages/settings";

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<ChatHome />} />
      <Route path="/c/:id" element={<ChatConversation />} />
      <Route path="/settings" element={<Settings />} />
      <Route path="/onboarding" element={<Onboarding />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
