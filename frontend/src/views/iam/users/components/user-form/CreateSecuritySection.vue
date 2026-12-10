<script setup lang="ts">
import { useI18n } from "vue-i18n";
import TfoIcon from "@/platform/components/icons/TfoIcon.vue";
import type { UserFormModel } from "./useUserForm";
import { TfoFormItem, TfoSwitch, TfoTextInput } from "@/platform";

const { t } = useI18n();

interface PasswordStrength {
  score: number;
  label: string;
  color: string;
}

defineProps<{
  model: UserFormModel;
  passwordStrength: PasswordStrength;
}>();

const emit = defineEmits<{ "generate-password": [] }>();
</script>

<template>
  <div>
    <TfoFormItem
      :label="t('iam.users.fields.email')"
      path="email"
    >
      <TfoTextInput
        v-model:value="model.email"
        :placeholder="t('iam.users.form.security.emailPlaceholder')"
      />
    </TfoFormItem>
    <TfoFormItem
      :label="t('iam.users.fields.password')"
      path="password"
    >
      <TfoTextInput
        v-model:value="model.password"
        type="password"
        show-password-on="click"
        :placeholder="t('iam.users.form.security.passwordPlaceholder')"
      >
        <template #suffix>
          <n-tooltip trigger="hover">
            <template #trigger>
              <TfoIcon
                icon="generate"
                class="generate-icon"
                @click.stop="emit('generate-password')"
              />
            </template>
            {{ t("iam.users.form.security.generateTooltip") }}
          </n-tooltip>
        </template>
      </TfoTextInput>
    </TfoFormItem>
    <div
      v-if="model.password"
      class="password-strength"
    >
      <div class="strength-bar">
        <div
          class="strength-fill"
          :style="{
            width: `${(passwordStrength.score / 6) * 100}%`,
            background: passwordStrength.color,
          }"
        />
      </div>
      <span
        class="strength-label"
        :style="{ color: passwordStrength.color }"
      >
        {{ passwordStrength.label }}
      </span>
    </div>
    <n-divider style="margin: 12px 0 8px" />
    <TfoFormItem :label="t('iam.users.form.security.verification')">
      <div class="toggle-row">
        <TfoSwitch v-model:value="model.sendEmailVerification" />
        <div class="toggle-text">
          <span class="toggle-title">{{ t("iam.users.form.security.sendVerificationEmail") }}</span>
          <span class="toggle-desc">{{
            model.sendEmailVerification
              ? t("iam.users.form.security.sendVerificationOn")
              : t("iam.users.form.security.sendVerificationOff")
          }}</span>
        </div>
      </div>
    </TfoFormItem>
    <TfoFormItem :label="t('iam.users.form.security.passwordPolicy')">
      <div class="toggle-row">
        <TfoSwitch v-model:value="model.forcePasswordChange" />
        <div class="toggle-text">
          <span class="toggle-title">
            {{ t("iam.users.form.security.forcePasswordReset") }}
          </span>
          <span class="toggle-desc">{{
            model.forcePasswordChange
              ? t("iam.users.form.security.forcePasswordOn")
              : t("iam.users.form.security.forcePasswordOff")
          }}</span>
        </div>
      </div>
    </TfoFormItem>
  </div>
</template>

<style scoped lang="scss" src="@/styles/sfc/views/iam/users/components/UserFormModal.scss"></style>
