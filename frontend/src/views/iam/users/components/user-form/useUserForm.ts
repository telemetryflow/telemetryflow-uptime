/**
 * Form state, validation, cascading-select loading, role management and submit
 * wiring for the IAM Users create / edit / reset-password modal.
 *
 * Extracted verbatim from `UserFormModal.vue` so the modal shell stays a thin
 * orchestrator. Behavior, rules and API calls are unchanged.
 */
import { ref, computed } from "vue";
import { useI18n } from "vue-i18n";
import { useMessage } from "naive-ui";
import type { FormInst, FormRules, SelectOption } from "naive-ui";
import { usersApi } from "@/api/users";
import { workspacesApi } from "@/api/workspaces";
import { tenantsApi } from "@/api/tenants";
import type { User, Role, Organization, Workspace, Tenant } from "@/types";

export type ModalMode = "create" | "edit" | "resetPassword" | "detail";

export interface UserFormModel {
  email: string;
  password: string;
  firstName: string;
  lastName: string;
  organizationId: string | null;
  workspaceId: string | null;
  tenantId: string | null;
  roleId: string | null;
  sendEmailVerification: boolean;
  forcePasswordChange: boolean;
  // Edit-only
  avatar: string;
  timezone: string;
  locale: string;
}

interface UseUserFormProps {
  organizations: Organization[];
  roles: Role[];
}

export function useUserForm(
  props: UseUserFormProps,
  emit: (event: "users-changed") => void,
) {
  const message = useMessage();
  const { t } = useI18n();

  // ==================== MODAL STATE ====================

  const showModal = ref(false);
  const modalMode = ref<ModalMode>("create");
  const modalLoading = ref(false);
  const formRef = ref<FormInst | null>(null);
  const selectedUser = ref<User | null>(null);

  const formModel = ref<UserFormModel>({
    email: "",
    password: "",
    firstName: "",
    lastName: "",
    organizationId: null,
    workspaceId: null,
    tenantId: null,
    roleId: null,
    sendEmailVerification: false,
    forcePasswordChange: false,
    avatar: "",
    timezone: "UTC",
    locale: "en-US",
  });

  // Password reset form
  const resetPasswordForm = ref({ password: "", confirm: "" });

  // Form-level cascading workspace/tenant options
  const modalWorkspaces = ref<Workspace[]>([]);
  const modalTenants = ref<Tenant[]>([]);
  const loadingModalWorkspaces = ref(false);
  const loadingModalTenants = ref(false);

  // ==================== PASSWORD GENERATOR ====================

  const passwordStrength = computed(() => {
    const p = formModel.value.password;
    if (!p) return { score: 0, label: "", color: "" };
    let score = 0;
    if (p.length >= 8) score++;
    if (p.length >= 12) score++;
    if (/[A-Z]/.test(p)) score++;
    if (/[a-z]/.test(p)) score++;
    if (/\d/.test(p)) score++;
    if (/[@$!%*?&#^()_\-+=]/.test(p)) score++;
    if (score <= 2)
      return { score, label: t("iam.users.form.strength.weak"), color: "#f44336" };
    if (score <= 4)
      return { score, label: t("iam.users.form.strength.fair"), color: "#ff9800" };
    if (score === 5)
      return { score, label: t("iam.users.form.strength.good"), color: "#4caf50" };
    return { score, label: t("iam.users.form.strength.strong"), color: "#2196f3" };
  });

  function secureRandomIndex(max: number): number {
    if (!Number.isInteger(max) || max <= 0) {
      throw new Error("secureRandomIndex requires a positive integer max");
    }
    const cryptoObj = window.crypto;
    const array = new Uint32Array(1);
    const limit = Math.floor(0x100000000 / max) * max;
    let value = 0;
    do {
      cryptoObj.getRandomValues(array);
      value = array[0];
    } while (value >= limit);
    return value % max;
  }

  function generatePassword() {
    const upper = "ABCDEFGHJKLMNPQRSTUVWXYZ";
    const lower = "abcdefghjkmnpqrstuvwxyz";
    const digits = "23456789";
    const special = "@$!%*?&#";
    const all = upper + lower + digits + special;
    const pwd = [
      upper[secureRandomIndex(upper.length)],
      upper[secureRandomIndex(upper.length)],
      lower[secureRandomIndex(lower.length)],
      lower[secureRandomIndex(lower.length)],
      digits[secureRandomIndex(digits.length)],
      digits[secureRandomIndex(digits.length)],
      special[secureRandomIndex(special.length)],
      special[secureRandomIndex(special.length)],
    ];
    for (let i = 0; i < 4; i++) {
      pwd.push(all[secureRandomIndex(all.length)]);
    }
    for (let i = pwd.length - 1; i > 0; i--) {
      const j = secureRandomIndex(i + 1);
      [pwd[i], pwd[j]] = [pwd[j], pwd[i]];
    }
    formModel.value.password = pwd.join("");
  }

  // ==================== FORM RULES ====================

  const createRules: FormRules = {
    email: [
      { required: true, message: t("iam.users.validation.emailRequired"), trigger: "blur" },
      { type: "email", message: t("iam.users.validation.emailValid"), trigger: "blur" },
    ],
    password: [
      { required: true, message: t("iam.users.validation.passwordRequired"), trigger: "blur" },
      { min: 8, message: t("iam.users.validation.passwordMin"), trigger: "blur" },
      {
        pattern: /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&#])/,
        message: t("iam.users.validation.passwordPattern"),
        trigger: "blur",
      },
    ],
    firstName: [
      { required: true, message: t("iam.users.validation.firstNameRequired"), trigger: "blur" },
    ],
    lastName: [
      { required: true, message: t("iam.users.validation.lastNameRequired"), trigger: "blur" },
    ],
  };

  const editRules: FormRules = {
    firstName: [
      { required: true, message: t("iam.users.validation.firstNameRequired"), trigger: "blur" },
    ],
    lastName: [
      { required: true, message: t("iam.users.validation.lastNameRequired"), trigger: "blur" },
    ],
  };

  const resetPasswordRules: FormRules = {
    password: [
      { required: true, message: t("iam.users.validation.passwordRequired"), trigger: "blur" },
      { min: 8, message: t("iam.users.validation.passwordMin"), trigger: "blur" },
      {
        pattern: /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&#])/,
        message: t("iam.users.validation.passwordPattern"),
        trigger: "blur",
      },
    ],
    confirm: [
      { required: true, message: t("iam.users.validation.confirmPasswordRequired"), trigger: "blur" },
      {
        validator: (_rule: unknown, value: string) => {
          if (value !== resetPasswordForm.value.password) {
            return new Error(t("iam.users.validation.passwordMismatch"));
          }
          return true;
        },
        trigger: "blur",
      },
    ],
  };

  // ==================== STATIC OPTIONS ====================

  const timezoneOptions: SelectOption[] = [
    { label: "UTC", value: "UTC" },
    { label: "Asia/Jakarta", value: "Asia/Jakarta" },
    { label: "Asia/Singapore", value: "Asia/Singapore" },
    { label: "America/New_York", value: "America/New_York" },
    { label: "America/Los_Angeles", value: "America/Los_Angeles" },
    { label: "Europe/London", value: "Europe/London" },
    { label: "Europe/Berlin", value: "Europe/Berlin" },
  ];

  const localeOptions: SelectOption[] = [
    { label: "English (US)", value: "en-US" },
    { label: "Bahasa Indonesia", value: "id-ID" },
    { label: "English (UK)", value: "en-GB" },
    { label: "German", value: "de-DE" },
  ];

  const modalOrgOptions = computed<SelectOption[]>(() => [
    { label: t("common.none"), value: null as unknown as string },
    ...props.organizations.map((o) => ({ label: o.name, value: o.id })),
  ]);

  const modalWorkspaceOptions = computed<SelectOption[]>(() => [
    { label: t("common.none"), value: null as unknown as string },
    ...modalWorkspaces.value.map((w) => ({ label: w.name, value: w.id })),
  ]);

  const modalTenantOptions = computed<SelectOption[]>(() => [
    { label: t("common.none"), value: null as unknown as string },
    ...modalTenants.value.map((t) => ({ label: t.name, value: t.id })),
  ]);

  const roleOptions = computed<SelectOption[]>(() =>
    props.roles.map((r) => ({ label: r.name, value: r.id })),
  );

  // ==================== VERTICAL TAB STATE ====================

  const createActiveTab = ref<"personal" | "security" | "organization">(
    "personal",
  );
  const createFormTabs = computed(() => [
    { key: "personal", label: t("iam.users.register.tabs.personal"), icon: "user-profile" },
    { key: "security", label: t("iam.users.register.tabs.security"), icon: "locked" },
    { key: "organization", label: t("iam.users.register.tabs.organization"), icon: "enterprise" },
  ]);
  const createTabDescriptions = computed<Record<string, string>>(() => ({
    personal: t("iam.users.form.tabDesc.createPersonal"),
    security: t("iam.users.form.tabDesc.createSecurity"),
    organization: t("iam.users.form.tabDesc.createOrganization"),
  }));

  const editActiveTab = ref<"profile" | "preferences" | "roles">("profile");
  const editFormTabs = computed(() => [
    { key: "profile", label: t("iam.users.form.tabs.profile"), icon: "user-profile" },
    { key: "preferences", label: t("iam.users.form.tabs.preferences"), icon: "settings" },
    { key: "roles", label: t("iam.users.form.tabs.roles"), icon: "user-role" },
  ]);
  const editTabDescriptions = computed<Record<string, string>>(() => ({
    profile: t("iam.users.form.tabDesc.editProfile"),
    preferences: t("iam.users.form.tabDesc.editPreferences"),
    roles: t("iam.users.form.tabDesc.editRoles"),
  }));

  // ==================== EDIT MODAL ROLE MANAGEMENT ====================

  const editUserRoles = ref<Role[]>([]);
  const editLoadingRoles = ref(false);

  async function loadEditUserRoles(userId: string) {
    editLoadingRoles.value = true;
    try {
      const data = await usersApi
        .getRoles(userId)
        .catch(() => ({ data: [] as Role[] }));
      editUserRoles.value = data.data || [];
    } finally {
      editLoadingRoles.value = false;
    }
  }

  async function editAssignRole(roleId: string) {
    if (!selectedUser.value) return;
    try {
      await usersApi.assignRole(selectedUser.value.id, roleId);
      await loadEditUserRoles(selectedUser.value.id);
      message.success(t("iam.assignments.messages.roleAssigned"));
    } catch (e: unknown) {
      message.error(e instanceof Error ? e.message : t("iam.assignments.messages.assignFailed"));
    }
  }

  async function editRevokeRole(roleId: string) {
    if (!selectedUser.value) return;
    try {
      await usersApi.revokeRole(selectedUser.value.id, roleId);
      await loadEditUserRoles(selectedUser.value.id);
      message.success(t("iam.assignments.messages.roleRevoked"));
    } catch (e: unknown) {
      message.error(e instanceof Error ? e.message : t("iam.assignments.messages.revokeFailed"));
    }
  }

  // ==================== CASCADING SELECT LOADING ====================

  async function loadModalWorkspaces(orgId: string | null) {
    modalWorkspaces.value = [];
    formModel.value.workspaceId = null;
    formModel.value.tenantId = null;
    modalTenants.value = [];
    if (!orgId) return;
    loadingModalWorkspaces.value = true;
    try {
      const res = await workspacesApi.list({
        organizationId: orgId,
        limit: 200,
      });
      modalWorkspaces.value = res.data;
    } finally {
      loadingModalWorkspaces.value = false;
    }
  }

  async function loadModalTenants(wsId: string | null) {
    modalTenants.value = [];
    formModel.value.tenantId = null;
    if (!wsId) return;
    loadingModalTenants.value = true;
    try {
      const res = await tenantsApi.list({ workspaceId: wsId, limit: 200 });
      modalTenants.value = res.data;
    } finally {
      loadingModalTenants.value = false;
    }
  }

  // ==================== MODAL OPEN/CLOSE ====================

  function openCreateModal() {
    modalMode.value = "create";
    createActiveTab.value = "personal";
    formModel.value = {
      email: "",
      password: "",
      firstName: "",
      lastName: "",
      organizationId: null,
      workspaceId: null,
      tenantId: null,
      roleId: null,
      sendEmailVerification: false,
      forcePasswordChange: false,
      avatar: "",
      timezone: "UTC",
      locale: "en-US",
    };
    modalWorkspaces.value = [];
    modalTenants.value = [];
    showModal.value = true;
  }

  function openEditModal(user: User) {
    selectedUser.value = user;
    modalMode.value = "edit";
    editActiveTab.value = "profile";
    formModel.value = {
      email: user.email,
      password: "",
      firstName: user.firstName,
      lastName: user.lastName,
      organizationId: user.organizationId ?? null,
      workspaceId: null,
      tenantId: user.tenantId ?? null,
      roleId: null,
      sendEmailVerification: false,
      forcePasswordChange: false,
      avatar: user.avatar ?? "",
      timezone: user.timezone,
      locale: user.locale,
    };
    showModal.value = true;
    loadEditUserRoles(user.id);
  }

  function openResetPasswordModal(user: User) {
    selectedUser.value = user;
    modalMode.value = "resetPassword";
    resetPasswordForm.value = { password: "", confirm: "" };
    showModal.value = true;
  }

  function closeModal() {
    showModal.value = false;
    selectedUser.value = null;
  }

  // ==================== SUBMIT HANDLERS ====================

  async function submitCreate() {
    try {
      await formRef.value?.validate();
    } catch {
      return;
    }
    modalLoading.value = true;
    try {
      await usersApi.create({
        username: formModel.value.email.split("@")[0],
        email: formModel.value.email,
        password: formModel.value.password,
        firstName: formModel.value.firstName,
        lastName: formModel.value.lastName,
        organizationId: formModel.value.organizationId ?? undefined,
        workspaceId: formModel.value.workspaceId ?? undefined,
        tenantId: formModel.value.tenantId ?? undefined,
        roleId: formModel.value.roleId ?? undefined,
        sendEmailVerification: formModel.value.sendEmailVerification,
        forcePasswordChange: formModel.value.forcePasswordChange,
      } as any);
      message.success(
        formModel.value.sendEmailVerification
          ? t("iam.users.messages.createdWithEmail")
          : t("iam.users.messages.created"),
      );
      closeModal();
      emit("users-changed");
    } catch (e: unknown) {
      message.error(e instanceof Error ? e.message : t("iam.users.messages.createFailed"));
    } finally {
      modalLoading.value = false;
    }
  }

  async function submitEdit() {
    if (!selectedUser.value) return;
    try {
      await formRef.value?.validate();
    } catch {
      return;
    }
    modalLoading.value = true;
    try {
      await usersApi.update(selectedUser.value.id, {
        firstName: formModel.value.firstName,
        lastName: formModel.value.lastName,
        avatar: formModel.value.avatar || undefined,
        timezone: formModel.value.timezone,
        locale: formModel.value.locale,
      });
      message.success(t("iam.users.messages.updated"));
      closeModal();
      emit("users-changed");
    } catch (e: unknown) {
      message.error(e instanceof Error ? e.message : t("iam.assignments.messages.updateFailed"));
    } finally {
      modalLoading.value = false;
    }
  }

  async function submitResetPassword() {
    try {
      await formRef.value?.validate();
    } catch {
      return;
    }
    if (!selectedUser.value) return;
    modalLoading.value = true;
    try {
      await usersApi.resetPassword(
        selectedUser.value.id,
        resetPasswordForm.value.password,
      );
      message.success(t("iam.users.messages.passwordReset"));
      closeModal();
    } catch (e: unknown) {
      message.error(e instanceof Error ? e.message : t("iam.users.messages.resetFailed"));
    } finally {
      modalLoading.value = false;
    }
  }

  const modalTitle = computed(() => {
    switch (modalMode.value) {
      case "create":
        return t("iam.users.register.title");
      case "edit":
        return t("iam.users.modalTitle.edit", {
          name: `${selectedUser.value?.firstName} ${selectedUser.value?.lastName}`,
        });
      case "resetPassword":
        return t("iam.users.modalTitle.reset", { email: selectedUser.value?.email ?? "" });
      case "detail":
        return t("iam.users.modalTitle.detail");
      default:
        return "";
    }
  });

  return {
    // state
    showModal,
    modalMode,
    modalLoading,
    formRef,
    selectedUser,
    formModel,
    resetPasswordForm,
    loadingModalWorkspaces,
    loadingModalTenants,
    // password
    passwordStrength,
    generatePassword,
    // rules
    createRules,
    editRules,
    resetPasswordRules,
    // options
    timezoneOptions,
    localeOptions,
    modalOrgOptions,
    modalWorkspaceOptions,
    modalTenantOptions,
    roleOptions,
    // tabs
    createActiveTab,
    createFormTabs,
    createTabDescriptions,
    editActiveTab,
    editFormTabs,
    editTabDescriptions,
    // roles
    editUserRoles,
    editLoadingRoles,
    editAssignRole,
    editRevokeRole,
    // cascading
    loadModalWorkspaces,
    loadModalTenants,
    // open/close
    openCreateModal,
    openEditModal,
    openResetPasswordModal,
    closeModal,
    // submit
    submitCreate,
    submitEdit,
    submitResetPassword,
    // misc
    modalTitle,
  };
}
