"""Decision service stub — frozen signature for B3."""
from app.schemas import DecisionDetail


def get_decision_detail(decision_id: str, viewer_id: str) -> DecisionDetail:
    raise NotImplementedError("implemented in prompt 4")
