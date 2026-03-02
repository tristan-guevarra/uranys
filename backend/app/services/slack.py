"""
URANYS Slack Integration Service
Send formatted notifications to Slack channels via webhook.
"""
import httpx
import logging
from typing import Dict, List, Optional
from app.core.config import settings

logger = logging.getLogger(__name__)


class SlackService:
    """Send rich Slack notifications via incoming webhooks."""

    @staticmethod
    async def send_webhook(
        webhook_url: str,
        blocks: List[Dict],
        text: str = "URANYS Alert",
    ) -> bool:
        """Send a Slack block message to a webhook URL."""
        if not webhook_url:
            logger.info("Slack notification skipped (no webhook URL)")
            return True

        try:
            async with httpx.AsyncClient() as client:
                resp = await client.post(
                    webhook_url,
                    json={"text": text, "blocks": blocks},
                    timeout=10,
                )
                if resp.status_code == 200:
                    logger.info(f"Slack notification sent: {text[:60]}")
                    return True
                else:
                    logger.error(f"Slack webhook failed: {resp.status_code} {resp.text}")
                    return False
        except Exception as e:
            logger.error(f"Slack send error: {e}")
            return False

    @staticmethod
    def churn_risk_blocks(
        customer_name: str,
        risk_score: float,
        risk_level: str,
        mrr: float,
        factors: List[str],
    ) -> List[Dict]:
        emoji = "🔴" if risk_score >= 80 else "🟠" if risk_score >= 60 else "🟡"
        factors_text = "\n".join(f"• {f}" for f in factors[:5])
        return [
            {
                "type": "header",
                "text": {"type": "plain_text", "text": f"{emoji} Churn Risk Alert"},
            },
            {
                "type": "section",
                "fields": [
                    {"type": "mrkdwn", "text": f"*Customer*\n{customer_name}"},
                    {"type": "mrkdwn", "text": f"*Risk Score*\n{risk_score}/100 ({risk_level})"},
                    {"type": "mrkdwn", "text": f"*MRR at Risk*\n${mrr:,.2f}"},
                    {"type": "mrkdwn", "text": f"*ARR at Risk*\n${mrr * 12:,.2f}"},
                ],
            },
            {
                "type": "section",
                "text": {"type": "mrkdwn", "text": f"*Top Contributing Factors:*\n{factors_text}"},
            },
            {
                "type": "actions",
                "elements": [
                    {
                        "type": "button",
                        "text": {"type": "plain_text", "text": "View in URANYS"},
                        "url": f"{settings.FRONTEND_URL}/dashboard/risk-table",
                        "style": "primary",
                    }
                ],
            },
            {"type": "divider"},
        ]

    @staticmethod
    def payment_failure_blocks(
        failure_count: int,
        total_at_risk: float,
        top_failure: str,
    ) -> List[Dict]:
        return [
            {
                "type": "header",
                "text": {"type": "plain_text", "text": "💳 Payment Failure Cluster"},
            },
            {
                "type": "section",
                "fields": [
                    {"type": "mrkdwn", "text": f"*Failed Payments*\n{failure_count}"},
                    {"type": "mrkdwn", "text": f"*Revenue at Risk*\n${total_at_risk:,.2f}"},
                    {"type": "mrkdwn", "text": f"*Top Failure Reason*\n{top_failure}"},
                ],
            },
            {
                "type": "actions",
                "elements": [
                    {
                        "type": "button",
                        "text": {"type": "plain_text", "text": "View Recovery Options"},
                        "url": f"{settings.FRONTEND_URL}/dashboard/payments",
                        "style": "primary",
                    }
                ],
            },
            {"type": "divider"},
        ]

    @staticmethod
    def weekly_digest_blocks(
        org_name: str,
        health_grade: str,
        mrr: float,
        mrr_change: float,
        new_risks: int,
        expansion_opps: int,
    ) -> List[Dict]:
        change_emoji = "📈" if mrr_change >= 0 else "📉"
        change_sign = "+" if mrr_change >= 0 else ""
        return [
            {
                "type": "header",
                "text": {"type": "plain_text", "text": f"📋 Weekly Revenue Digest — {org_name}"},
            },
            {
                "type": "section",
                "fields": [
                    {"type": "mrkdwn", "text": f"*Health Grade*\n{health_grade}"},
                    {"type": "mrkdwn", "text": f"*Current MRR*\n${mrr:,.0f}"},
                    {"type": "mrkdwn", "text": f"*MRR Change*\n{change_emoji} {change_sign}${abs(mrr_change):,.0f}"},
                    {"type": "mrkdwn", "text": f"*New Risks*\n{new_risks}"},
                    {"type": "mrkdwn", "text": f"*Expansion Opps*\n{expansion_opps}"},
                ],
            },
            {
                "type": "actions",
                "elements": [
                    {
                        "type": "button",
                        "text": {"type": "plain_text", "text": "Open Dashboard"},
                        "url": f"{settings.FRONTEND_URL}/dashboard/overview",
                        "style": "primary",
                    }
                ],
            },
        ]


slack_service = SlackService()
