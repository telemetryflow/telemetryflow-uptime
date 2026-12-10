import type { RouteRecordRaw } from "vue-router";

// AI domain — Ask TFO-Assistant (chat) + AI Agents (BYOLLM providers/agents).
export const aiRoutes: RouteRecordRaw[] = [
  {
    // Ask TFO-Assistant — standalone chat page. Reuses the shared <ChatSurface>
    // (same store/api/picker as the floating overlay).
    path: "ai/ai-assistant",
    name: "AskTfoAssistant",
    component: () => import("@/views/ai/ask-assistant/index.vue"),
    meta: {
      title: "Ask TFO-Assistant",
      icon: "carbon:chat",
      requiresAuth: true,
      requiredPermissions: ["llm:chat"],
    },
  },
  {
    path: "ai/ai-agents",
    name: "AIAssistant",
    component: () => import("@/views/settings/llm/index.vue"),
    meta: { title: "AI Agents", icon: "carbon:machine-learning-model" },
  },
];
