/**
 * useMonitorForm - form state, validation, submit & test wiring for MonitorFormModal.
 * Extracted from MonitorFormModal.vue (structural refactor, behavior preserved).
 */
import { ref, computed, watch } from "vue";
import { useI18n } from "vue-i18n";
import { useMessage } from "naive-ui";
import type { FormInst } from "naive-ui";
import type {
  MonitorType,
  HttpMethod,
  Monitor,
  CreateMonitorRequest,
  UpdateMonitorRequest,
} from "@/types/uptime";
import uptimeApi from "@/api/uptime";

// Authentication method types
export type AuthMethod =
  | "none"
  | "basic"
  | "bearer"
  | "api_key"
  | "digest"
  | "ntlm"
  | "oauth2";

export type FormTab = "general" | "notifications" | "http" | "advanced";

export interface MonitorForm {
  // General
  name: string;
  type: MonitorType;
  url: string;
  description: string;
  interval: number;
  timeout: number;
  retries: number;
  tags: string[];

  // Notifications
  notificationChannelIds: string[];

  // HTTP Options
  httpMethod: HttpMethod;
  httpBodyEncoding: "json" | "xml" | "form" | "raw";
  httpBody: string;
  httpHeaders: string;

  // Authentication
  authMethod: AuthMethod;
  authUsername: string;
  authPassword: string;
  authBearerToken: string;
  authApiKeyHeader: string;
  authApiKeyValue: string;
  authApiKeyLocation: "header" | "query";
  authOAuth2TokenUrl: string;
  authOAuth2ClientId: string;
  authOAuth2ClientSecret: string;
  authOAuth2Scope: string;

  // Advanced
  sslCertExpiryNotify: number;
  ignoreTlsErrors: boolean;
  maxRedirects: number;
  acceptedStatusCodes: string[];
  upsideDown: boolean;
  environment: string;
}

export interface TestResult {
  status: "success" | "failure" | "timeout";
  statusCode?: number;
  responseTime: number;
  message?: string;
  error?: string;
}

interface UseMonitorFormProps {
  show: boolean;
  monitor?: Monitor | null;
}

type EmitFn = {
  (e: "update:show", value: boolean): void;
  (e: "save", data: CreateMonitorRequest | UpdateMonitorRequest): void;
};

function createEmptyForm(): MonitorForm {
  return {
    name: "",
    type: "https",
    url: "",
    description: "",
    interval: 60,
    timeout: 30,
    retries: 3,
    tags: [],
    notificationChannelIds: [],
    httpMethod: "GET",
    httpBodyEncoding: "json",
    httpBody: "",
    httpHeaders: "",
    // Authentication defaults
    authMethod: "none",
    authUsername: "",
    authPassword: "",
    authBearerToken: "",
    authApiKeyHeader: "X-API-Key",
    authApiKeyValue: "",
    authApiKeyLocation: "header",
    authOAuth2TokenUrl: "",
    authOAuth2ClientId: "",
    authOAuth2ClientSecret: "",
    authOAuth2Scope: "",
    // Advanced
    sslCertExpiryNotify: 30,
    ignoreTlsErrors: false,
    maxRedirects: 5,
    acceptedStatusCodes: ["200-299"],
    upsideDown: false,
    environment: "",
  };
}

// Collapse individual status codes into ranges:
// [200,201,202,203,204,301,302] → ["200-204","301","302"]
function collapseStatusCodes(codes: number[]): string[] {
  if (!codes || codes.length === 0) return [];
  const sorted = [...new Set(codes)].sort((a, b) => a - b);
  const ranges: string[] = [];
  let start = sorted[0];
  let end = sorted[0];

  for (let i = 1; i < sorted.length; i++) {
    if (sorted[i] === end + 1) {
      end = sorted[i];
    } else {
      ranges.push(start === end ? String(start) : `${start}-${end}`);
      start = sorted[i];
      end = sorted[i];
    }
  }
  ranges.push(start === end ? String(start) : `${start}-${end}`);
  return ranges;
}

// Helper to extract environment from tags
function getEnvironmentFromTags(tags: string[]): string {
  for (const tag of tags) {
    const lowerTag = tag.toLowerCase();
    if (lowerTag === "production" || lowerTag === "prod") return "production";
    if (lowerTag === "staging" || lowerTag === "stage") return "staging";
    if (lowerTag === "development" || lowerTag === "dev") return "development";
    if (lowerTag === "internal") return "internal";
  }
  return "";
}

export function useMonitorForm(props: UseMonitorFormProps, emit: EmitFn) {
  const message = useMessage();
  const { t } = useI18n();
  const formRef = ref<FormInst | null>(null);

  const activeTab = ref<FormTab>("general");

  const form = ref<MonitorForm>(createEmptyForm());

  // ==================== VALIDATION ====================

  const formRules = {
    name: [{ required: true, message: t("monitoring.uptime.form.validation.nameRequired"), trigger: "blur" }],
    url: [{ required: true, message: t("monitoring.uptime.form.validation.urlRequired"), trigger: "blur" }],
  };

  // ==================== EDIT MODE ====================

  const isEditMode = computed(() => !!props.monitor);
  const modalTitle = computed(() =>
    isEditMode.value ? t("monitoring.uptime.form.editTitle") : t("monitoring.uptime.form.addTitle"),
  );

  // Show HTTP tab only for HTTP/HTTPS types
  const showHttpTab = computed(
    () => form.value.type === "http" || form.value.type === "https",
  );

  watch(
    () => props.show,
    (newVal) => {
      if (newVal) {
        activeTab.value = "general";
        if (props.monitor) {
          // Edit mode - populate form
          const m = props.monitor;
          form.value = {
            name: m.name,
            type: m.type,
            url: m.url,
            description: m.description || "",
            interval: m.interval,
            timeout: m.timeout,
            retries: m.retries,
            tags: [...m.tags],
            notificationChannelIds: [...(m.notificationChannels || [])],
            httpMethod: m.httpMethod || "GET",
            httpBodyEncoding: "json",
            httpBody: m.httpBody || "",
            httpHeaders: m.httpHeaders
              ? JSON.stringify(m.httpHeaders, null, 2)
              : "",
            // Authentication - preserve existing if available
            authMethod: (m as any).authMethod || "none",
            authUsername: (m as any).authUsername || "",
            authPassword: "",
            authBearerToken: "",
            authApiKeyHeader: (m as any).authApiKeyHeader || "X-API-Key",
            authApiKeyValue: "",
            authApiKeyLocation: (m as any).authApiKeyLocation || "header",
            authOAuth2TokenUrl: (m as any).authOAuth2TokenUrl || "",
            authOAuth2ClientId: (m as any).authOAuth2ClientId || "",
            authOAuth2ClientSecret: "",
            authOAuth2Scope: (m as any).authOAuth2Scope || "",
            // Advanced
            sslCertExpiryNotify: m.sslExpiryWarningDays ?? 30,
            ignoreTlsErrors: m.ignoreTlsErrors ?? false,
            maxRedirects: m.maxRedirects ?? 5,
            acceptedStatusCodes: m.acceptedStatusCodes?.length
              ? collapseStatusCodes(m.acceptedStatusCodes)
              : ["200-299"],
            upsideDown: m.upsideDown ?? false,
            environment: getEnvironmentFromTags(m.tags),
          };
        } else {
          // Create mode - reset form
          form.value = createEmptyForm();
        }
      }
    },
  );

  // ==================== ACTIONS ====================

  function closeModal() {
    emit("update:show", false);
  }

  async function handleSave() {
    try {
      await formRef.value?.validate();
    } catch {
      message.warning(t("monitoring.uptime.form.messages.fillRequired"));
      activeTab.value = "general";
      return;
    }

    // Additional validation
    if (!form.value.name || !form.value.name.trim()) {
      message.error(t("monitoring.uptime.messages.nameRequired"));
      activeTab.value = "general";
      return;
    }
    if (!form.value.url || !form.value.url.trim()) {
      message.error(t("monitoring.uptime.messages.urlRequired"));
      activeTab.value = "general";
      return;
    }

    // Parse headers
    let headers: Record<string, string> | undefined;
    if (form.value.httpHeaders.trim()) {
      try {
        headers = JSON.parse(form.value.httpHeaders);
      } catch {
        message.warning(t("monitoring.uptime.form.messages.invalidHeaders"));
        activeTab.value = "http";
        return;
      }
    }

    // Parse accepted status codes from array
    let acceptedStatusCodes: number[] | undefined;
    if (form.value.acceptedStatusCodes.length > 0) {
      const codes: number[] = [];
      for (const part of form.value.acceptedStatusCodes) {
        if (part.includes("-")) {
          const [start, end] = part.split("-").map((n) => parseInt(n.trim()));
          for (let i = start; i <= end; i++) {
            codes.push(i);
          }
        } else {
          codes.push(parseInt(part));
        }
      }
      acceptedStatusCodes = codes;
    }

    // Build tags array including environment
    const tags = [...form.value.tags];
    // Remove any existing environment tags
    const envTags = [
      "production",
      "prod",
      "staging",
      "stage",
      "development",
      "dev",
      "internal",
    ];
    const filteredTags = tags.filter((t) => !envTags.includes(t.toLowerCase()));
    // Add selected environment tag
    if (form.value.environment) {
      filteredTags.unshift(form.value.environment);
    }

    const data: CreateMonitorRequest | UpdateMonitorRequest = {
      name: form.value.name.trim(),
      url: form.value.url.trim(),
      type: form.value.type,
      description: form.value.description?.trim() || undefined,
      interval: form.value.interval,
      timeout: form.value.timeout,
      retries: form.value.retries,
      tags: filteredTags,
      httpConfig:
        form.value.type === "http" || form.value.type === "https"
          ? {
              method: form.value.httpMethod,
              headers,
              body: form.value.httpBody || undefined,
              acceptedStatusCodes,
              maxRedirects: form.value.maxRedirects,
              ignoreTlsErrors: form.value.ignoreTlsErrors,
            }
          : undefined,
      sslConfig: { expiryDaysWarning: form.value.sslCertExpiryNotify },
      metadata: { upsideDown: form.value.upsideDown },
      notificationChannels:
        form.value.notificationChannelIds.length > 0
          ? form.value.notificationChannelIds
          : undefined,
    };

    emit("save", data);
  }

  // ==================== TEST CHECK ====================

  const isTesting = ref(false);
  const testResult = ref<TestResult | null>(null);

  async function handleTest() {
    if (!form.value.url?.trim()) {
      message.warning(t("monitoring.uptime.form.messages.enterUrlToTest"));
      activeTab.value = "general";
      return;
    }

    isTesting.value = true;
    testResult.value = null;

    try {
      // Parse headers for the test payload
      let headers: Record<string, string> | undefined;
      if (form.value.httpHeaders?.trim()) {
        try {
          headers = JSON.parse(form.value.httpHeaders);
        } catch {
          // ignore invalid headers for test
        }
      }

      const result = await uptimeApi.testMonitor({
        url: form.value.url.trim(),
        type: form.value.type,
        timeout: form.value.timeout,
        http_config:
          form.value.type === "http" || form.value.type === "https"
            ? {
                method: form.value.httpMethod as any,
                headers,
                body: form.value.httpBody || undefined,
                ignore_tls_errors: form.value.ignoreTlsErrors,
              }
            : undefined,
      });

      testResult.value = result as any;

      if (result.status === "success") {
        message.success(
          t("monitoring.uptime.form.messages.testReachable", {
            ms: result.responseTime,
            http: result.statusCode ? ` (HTTP ${result.statusCode})` : "",
          }),
        );
      } else {
        message.error(
          t("monitoring.uptime.form.messages.testFailed", {
            error: result.error || result.message || t("monitoring.uptime.form.messages.unreachable"),
          }),
        );
      }
    } catch (err: any) {
      message.error(t("monitoring.uptime.form.messages.testError", { error: err?.message || t("monitoring.uptime.form.messages.unknownError") }));
    } finally {
      isTesting.value = false;
    }
  }

  return {
    formRef,
    form,
    activeTab,
    formRules,
    isEditMode,
    modalTitle,
    showHttpTab,
    isTesting,
    testResult,
    closeModal,
    handleSave,
    handleTest,
  };
}
