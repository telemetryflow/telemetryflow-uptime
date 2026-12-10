import type { GuideBuilder } from "./types";

export const buildGooglePubSubGuide: GuideBuilder = ({ instance }) => {
  return {
    intro: `Google Cloud Pub/Sub monitoring uses the Cloud Monitoring API (the time-series endpoint). The agent authenticates with a GCP service account key and emits metrics under \`pubsub.google.*\`. The project owner must grant the Monitoring Viewer role to the service account.`,
    steps: [
      {
        title: "Create a dedicated GCP service account",
        description: `Create a service account in the project that owns the Pub/Sub subscriptions. Do not reuse an application service account.`,
        snippets: [
          {
            label: "gcloud CLI",
            language: "bash",
            code: `# Set your project id
PROJECT_ID=my-gcp-project

gcloud config set project $PROJECT_ID

# Create the service account
gcloud iam service-accounts create tfo-monitor \\
  --display-name="TelemetryFlow Pub/Sub Monitor"

# Grant Monitoring Viewer (roles/monitoring.viewer)
gcloud projects add-iam-policy-binding $PROJECT_ID \\
  --member="serviceAccount:tfo-monitor@$PROJECT_ID.iam.gserviceaccount.com" \\
  --role="roles/monitoring.viewer"

# Grant Pub/Sub Viewer so the agent can list subscriptions
gcloud projects add-iam-policy-binding $PROJECT_ID \\
  --member="serviceAccount:tfo-monitor@$PROJECT_ID.iam.gserviceaccount.com" \\
  --role="roles/pubsub.viewer"`,
          },
        ],
      },
      {
        title: "Create and download a JSON key",
        description: `Generate a key file the agent will read. Store it in a path accessible to the agent service account.`,
        snippets: [
          {
            label: "gcloud CLI",
            language: "bash",
            code: `PROJECT_ID=my-gcp-project

gcloud iam service-accounts keys create /etc/tfo/secrets/gcp-pubsub-sa.json \\
  --iam-account="tfo-monitor@$PROJECT_ID.iam.gserviceaccount.com"

# Lock down permissions
chmod 0600 /etc/tfo/secrets/gcp-pubsub-sa.json`,
          },
        ],
      },
      {
        title: "Verify API access",
        description: `Confirm the service account can read Cloud Monitoring metrics.`,
        snippets: [
          {
            label: "Bash",
            language: "bash",
            code: `# Acquire an access token
TOKEN=$(gcloud auth print-access-token \\
  --credential-file-override=/etc/tfo/secrets/gcp-pubsub-sa.json)

# Pull the Oldest unacked message (seconds) for a subscription
curl -s -H "Authorization: Bearer $TOKEN" \\
  --header 'Content-Type: application/json' \\
  --data '{
    "filter": "metric.type=\\"pubsub.googleapis.com/subscription/oldest_unacked_message_age\\"",
    "interval": {
      "endTime": "'"$(date -u +%Y-%m-%dT%H:%M:%SZ)"'",
      "startTime": "'"$(date -u -d '15 min ago' +%Y-%m-%dT%H:%M:%SZ)"'"
    }
  }' \\
  "https://monitoring.googleapis.com/v3/projects/my-gcp-project/timeSeries" | jq`,
          },
        ],
      },
      {
        title: "Wire the instance in the agent",
        description: `Use \`subscription_filter\` to limit collection to a subset of subscriptions (regex).`,
        snippets: [
          {
            label: "tfo-agent.yaml",
            language: "yaml",
            code: `pubsub:
  google_pubsub:
    enabled: true
    stats_interval: 60s
    tags:
      tier: "messaging"
    instances:
      - name: "${instance.name || "gcp-pubsub-prod"}"
        project_id: "${instance.databaseName || "my-gcp-project"}"
        credentials_file: "/etc/tfo/secrets/gcp-pubsub-sa.json"
        # Limit collection to subscriptions matching this regex (empty = all)
        subscription_filter: "^orders-.*"
        tags:
          provider: "gcp"`,
          },
        ],
      },
    ],
  };
};
