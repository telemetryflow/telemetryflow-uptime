<script setup lang="ts">
import { h } from "vue";
import { useI18n } from "vue-i18n";
import { NCard, NText } from "naive-ui";
import type { SelectOption } from "naive-ui";
import TfoIcon from "@/platform/components/icons/TfoIcon.vue";
import { TfoSelect } from "@/platform";
import type { NotificationChannelType } from "@/types";
import { useNotificationChannelsState } from "../useNotificationChannelsState";
import { getChannelColor } from "../notificationChannels.helpers";

const { t } = useI18n();
const state = useNotificationChannelsState();

type DefaultOption = SelectOption & { icon?: string; channelType?: string };

function renderDefaultLabel(option: DefaultOption) {
  const { color } = option.channelType
    ? getChannelColor(option.channelType as NotificationChannelType)
    : { color: "#6b7280" };
  return h("div", { style: "display: flex; align-items: center; gap: 8px" }, [
    option.icon ? h(TfoIcon, { icon: option.icon, size: 16, style: `color: ${color}` }) : null,
    h("span", null, option.label as string),
  ]);
}

function renderDefaultTag({
  option,
  handleClose,
}: {
  option: DefaultOption;
  handleClose: () => void;
}) {
  const { color, bg } = option.channelType
    ? getChannelColor(option.channelType as NotificationChannelType)
    : { color: "#6b7280", bg: "rgba(107,114,128,0.1)" };
  return h(
    "span",
    {
      style: {
        display: "inline-flex",
        alignItems: "center",
        gap: "4px",
        padding: "2px 8px",
        borderRadius: "4px",
        fontSize: "0.75rem",
        fontWeight: "600",
        backgroundColor: bg,
        color: color,
        marginRight: "4px",
        marginTop: "2px",
        marginBottom: "2px",
      },
    },
    [
      option.icon ? h(TfoIcon, { icon: option.icon, size: 12, style: `color: ${color}` }) : null,
      h("span", null, option.label as string),
      h(
        "span",
        {
          style:
            "cursor: pointer; margin-left: 4px; opacity: 0.6; font-size: 14px; line-height: 1",
          onClick: (e: Event) => {
            e.stopPropagation();
            handleClose();
          },
        },
        "\u00d7",
      ),
    ],
  );
}
</script>

<template>
  <NCard
    size="small"
    class="defaults-card"
  >
    <div class="defaults-content">
      <div class="defaults-label">
        <TfoIcon
          icon="carbon:star-filled"
          class="defaults-icon"
        />
        <div>
          <NText strong>
            {{ t('settings.notifications.defaults.title') }}
          </NText>
          <br />
          <NText
            depth="3"
            style="font-size: 12px"
          >
            {{ t('settings.notifications.defaults.hint') }}
          </NText>
        </div>
      </div>
      <TfoSelect
        :value="state.defaultChannelIds"
        :options="state.defaultChannelOptions"
        :render-label="renderDefaultLabel"
        :render-tag="renderDefaultTag"
        multiple
        :max-tag-count="3"
        :placeholder="t('settings.notifications.defaults.placeholder')"
        style="min-width: 300px; max-width: 500px"
        @update:value="state.handleDefaultsChange"
      />
    </div>
  </NCard>
</template>

<style scoped lang="scss" src="@/styles/sfc/views/settings/notification-channels/components/NotificationChannelsDefaultsCard.scss"></style>
