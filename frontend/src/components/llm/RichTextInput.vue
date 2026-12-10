<template>
  <div style="border:1px solid var(--border-subtle);border-radius:var(--radius-md);background:var(--bg-card);overflow:hidden">
    <!-- Formatting Toolbar -->
    <div style="display:flex;align-items:center;gap:4px;padding:4px 8px;background:var(--bg-secondary);border-bottom:1px solid var(--border-subtle)">
      <!-- Text Formatting -->
      <n-tooltip>
        <template #trigger>
          <TfoButton
            variant="ghost"
            size="sm"
            :disabled="disabled"
            @click="insertFormat('bold')"
          >
            <TfoIcon icon="carbon:text-bold" :size="16" />
          </TfoButton>
        </template>
        Bold (Ctrl+B)
      </n-tooltip>

      <n-tooltip>
        <template #trigger>
          <TfoButton
            variant="ghost"
            size="sm"
            :disabled="disabled"
            @click="insertFormat('italic')"
          >
            <TfoIcon icon="carbon:text-italic" :size="16" />
          </TfoButton>
        </template>
        Italic (Ctrl+I)
      </n-tooltip>

      <n-tooltip>
        <template #trigger>
          <TfoButton
            variant="ghost"
            size="sm"
            :disabled="disabled"
            @click="insertFormat('code')"
          >
            <TfoIcon icon="carbon:code" :size="16" />
          </TfoButton>
        </template>
        Code
      </n-tooltip>

      <hr style="border:none;border-left:1px solid var(--border-subtle);height:16px;margin:0 4px">

      <!-- Lists -->
      <n-tooltip>
        <template #trigger>
          <TfoButton
            variant="ghost"
            size="sm"
            :disabled="disabled"
            @click="insertFormat('bullet')"
          >
            <TfoIcon icon="carbon:list-bulleted" :size="16" />
          </TfoButton>
        </template>
        Bullet List
      </n-tooltip>

      <n-tooltip>
        <template #trigger>
          <TfoButton
            variant="ghost"
            size="sm"
            :disabled="disabled"
            @click="insertFormat('number')"
          >
            <TfoIcon icon="carbon:list-numbered" :size="16" />
          </TfoButton>
        </template>
        Numbered List
      </n-tooltip>

      <hr style="border:none;border-left:1px solid var(--border-subtle);height:16px;margin:0 4px">

      <!-- Block Elements -->
      <n-tooltip>
        <template #trigger>
          <TfoButton
            variant="ghost"
            size="sm"
            :disabled="disabled"
            @click="insertFormat('heading')"
          >
            <TfoIcon icon="carbon:heading" :size="16" />
          </TfoButton>
        </template>
        Heading
      </n-tooltip>

      <n-tooltip>
        <template #trigger>
          <TfoButton
            variant="ghost"
            size="sm"
            :disabled="disabled"
            @click="insertFormat('quote')"
          >
            <TfoIcon icon="carbon:quotes" :size="16" />
          </TfoButton>
        </template>
        Quote
      </n-tooltip>

      <n-tooltip>
        <template #trigger>
          <TfoButton
            variant="ghost"
            size="sm"
            :disabled="disabled"
            @click="insertFormat('codeblock')"
          >
            <TfoIcon icon="carbon:code-block" :size="16" />
          </TfoButton>
        </template>
        Code Block
      </n-tooltip>

      <hr style="border:none;border-left:1px solid var(--border-subtle);height:16px;margin:0 4px">

      <!-- Table -->
      <n-popover
        trigger="click"
        placement="top"
        :z-index="2147483647"
      >
        <template #trigger>
          <n-tooltip>
            <template #trigger>
              <TfoButton
                variant="ghost"
                size="sm"
                :disabled="disabled"
              >
                <TfoIcon icon="carbon:table" :size="16" />
              </TfoButton>
            </template>
            Insert Table
          </n-tooltip>
        </template>
        <div style="padding:8px">
          <div style="font-size:14px;font-weight:500;margin-bottom:8px">Insert Table</div>
          <div style="display:flex;align-items:center;gap:8px;margin-bottom:8px">
            <n-input-number
              v-model:value="tableRows"
              size="small"
              :min="1"
              :max="10"
              placeholder="Rows"
              style="width:80px"
            />
            <span>×</span>
            <n-input-number
              v-model:value="tableCols"
              size="small"
              :min="1"
              :max="10"
              placeholder="Cols"
              style="width:80px"
            />
          </div>
          <TfoButton
            variant="primary"
            size="sm"
            style="width:100%"
            @click="insertTable"
          >
            Insert
          </TfoButton>
        </div>
      </n-popover>

      <n-tooltip>
        <template #trigger>
          <TfoButton
            variant="ghost"
            size="sm"
            :disabled="disabled"
            @click="insertFormat('link')"
          >
            <TfoIcon icon="carbon:link" :size="16" />
          </TfoButton>
        </template>
        Insert Link
      </n-tooltip>

      <div style="flex:1" />

      <!-- Preview Toggle -->
      <n-tooltip>
        <template #trigger>
          <TfoButton
            :variant="showPreview ? 'primary' : 'ghost'"
            size="sm"
            @click="showPreview = !showPreview"
          >
            <TfoIcon icon="carbon:magnify" :size="16" />
          </TfoButton>
        </template>
        {{ showPreview ? 'Hide Preview' : 'Show Preview' }}
      </n-tooltip>
    </div>

    <!-- Input Area -->
    <div>
      <textarea
        ref="textareaRef"
        :value="modelValue"
        :placeholder="placeholder"
        :disabled="disabled"
        :style="{
          width: '100%',
          padding: '8px 12px',
          border: 'none',
          outline: 'none',
          resize: resizable ? 'vertical' : 'none',
          fontFamily: 'inherit',
          fontSize: '14px',
          lineHeight: '1.5',
          background: 'transparent',
          color: 'inherit',
          minHeight: minHeight + 'px',
          maxHeight: maxHeight + 'px',
          overflowY: resizable ? 'auto' : undefined,
          boxSizing: 'border-box',
        }"
        @input="handleInput"
        @keydown="handleKeydown"
      />
    </div>

    <!-- Preview (Optional) -->
    <div
      v-if="showPreview && modelValue"
      style="padding:8px;border-top:1px solid var(--border-subtle);background:var(--bg-secondary);max-height:150px;overflow-y:auto"
    >
      <div style="font-size:12px;color:var(--text-muted);margin-bottom:4px">Preview:</div>
      <div
        style="font-size:13px;line-height:1.5"
        v-html="renderedPreview"
      />
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, watch, nextTick } from "vue";
import { NTooltip, NPopover, NInputNumber } from "naive-ui";
import TfoButton from "@/platform/components/buttons/TfoButton.vue";
import TfoIcon from "@/platform/components/icons/TfoIcon.vue";
import { marked } from "marked";
import DOMPurify from "dompurify";

const props = withDefaults(
  defineProps<{
    modelValue: string;
    placeholder?: string;
    disabled?: boolean;
    minHeight?: number;
    maxHeight?: number;
    resizable?: boolean;
  }>(),
  {
    placeholder: "Type a message...",
    disabled: false,
    minHeight: 40,
    maxHeight: 200,
    resizable: false,
  }
);

const emit = defineEmits<{
  (e: "update:modelValue", value: string): void;
  (e: "submit"): void;
}>();

const textareaRef = ref<HTMLTextAreaElement | null>(null);
const showPreview = ref(false);
const tableRows = ref(3);
const tableCols = ref(3);

// Render markdown preview
const renderedPreview = computed(() => {
  if (!props.modelValue) return "";
  const html = marked(props.modelValue) as string;
  return DOMPurify.sanitize(html);
});

function handleInput(e: Event) {
  const target = e.target as HTMLTextAreaElement;
  emit("update:modelValue", target.value);
  autoResize();
}

function handleKeydown(e: KeyboardEvent) {
  // Submit on Enter (without Shift)
  if (e.key === "Enter" && !e.shiftKey) {
    e.preventDefault();
    emit("submit");
    return;
  }

  // Keyboard shortcuts
  if (e.ctrlKey || e.metaKey) {
    switch (e.key.toLowerCase()) {
      case "b":
        e.preventDefault();
        insertFormat("bold");
        break;
      case "i":
        e.preventDefault();
        insertFormat("italic");
        break;
    }
  }
}

function autoResize() {
  nextTick(() => {
    if (textareaRef.value) {
      textareaRef.value.style.height = "auto";
      const scrollHeight = textareaRef.value.scrollHeight;
      textareaRef.value.style.height = Math.min(scrollHeight, props.maxHeight) + "px";
    }
  });
}

function insertFormat(type: string) {
  if (!textareaRef.value) return;

  const textarea = textareaRef.value;
  const start = textarea.selectionStart;
  const end = textarea.selectionEnd;
  const selectedText = props.modelValue.substring(start, end);
  const beforeText = props.modelValue.substring(0, start);
  const afterText = props.modelValue.substring(end);

  let insertText = "";
  let cursorOffset = 0;

  switch (type) {
    case "bold":
      insertText = `**${selectedText || "bold text"}**`;
      cursorOffset = selectedText ? insertText.length : 2;
      break;
    case "italic":
      insertText = `*${selectedText || "italic text"}*`;
      cursorOffset = selectedText ? insertText.length : 1;
      break;
    case "code":
      insertText = `\`${selectedText || "code"}\``;
      cursorOffset = selectedText ? insertText.length : 1;
      break;
    case "bullet":
      insertText = `\n- ${selectedText || "List item"}`;
      cursorOffset = insertText.length;
      break;
    case "number":
      insertText = `\n1. ${selectedText || "List item"}`;
      cursorOffset = insertText.length;
      break;
    case "heading":
      insertText = `\n## ${selectedText || "Heading"}`;
      cursorOffset = insertText.length;
      break;
    case "quote":
      insertText = `\n> ${selectedText || "Quote"}`;
      cursorOffset = insertText.length;
      break;
    case "codeblock":
      insertText = `\n\`\`\`\n${selectedText || "code"}\n\`\`\``;
      cursorOffset = selectedText ? insertText.length : 5;
      break;
    case "link":
      insertText = `[${selectedText || "link text"}](url)`;
      cursorOffset = selectedText ? insertText.length - 1 : insertText.length - 4;
      break;
  }

  const newValue = beforeText + insertText + afterText;
  emit("update:modelValue", newValue);

  // Set cursor position
  nextTick(() => {
    if (textareaRef.value) {
      const newPosition = start + cursorOffset;
      textareaRef.value.focus();
      textareaRef.value.setSelectionRange(newPosition, newPosition);
    }
  });
}

function insertTable() {
  if (!textareaRef.value) return;

  const textarea = textareaRef.value;
  const start = textarea.selectionStart;
  const beforeText = props.modelValue.substring(0, start);
  const afterText = props.modelValue.substring(start);

  // Build table markdown
  let table = "\n";

  // Header row
  const headers = Array(tableCols.value)
    .fill("")
    .map((_, i) => `Header ${i + 1}`)
    .join(" | ");
  table += `| ${headers} |\n`;

  // Separator row
  const separator = Array(tableCols.value)
    .fill("---")
    .join(" | ");
  table += `| ${separator} |\n`;

  // Data rows
  for (let r = 0; r < tableRows.value; r++) {
    const cells = Array(tableCols.value)
      .fill("")
      .map((_, c) => `Cell ${r + 1}-${c + 1}`)
      .join(" | ");
    table += `| ${cells} |\n`;
  }

  const newValue = beforeText + table + afterText;
  emit("update:modelValue", newValue);

  nextTick(() => {
    if (textareaRef.value) {
      textareaRef.value.focus();
    }
  });
}

// Auto-resize on initial value
watch(
  () => props.modelValue,
  () => {
    autoResize();
  },
  { immediate: true }
);
</script>
