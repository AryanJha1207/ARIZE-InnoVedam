"""Notifications router: list, transition status, and resolve review required actions."""
from __future__ import annotations

import sqlite3
from typing import Optional

from fastapi import APIRouter, Depends, Query
from pydantic import BaseModel

from app.db import get_db
from app.schemas import Employee, Notification
from app.services import actions
from app.services.auth import require_user

router = APIRouter(prefix="/api/notifications")


class TransitionRequest(BaseModel):
    to: str
    note: Optional[str] = None


class ResolveRequest(BaseModel):
    action: str
    note: Optional[str] = None


@router.get("", response_model=list[Notification])
def list_notifications(
    mine: bool = Query(default=True),
    decision_id: Optional[str] = Query(default=None),
    status: Optional[str] = Query(default=None),
    db: sqlite3.Connection = Depends(get_db),
    viewer: Employee = Depends(require_user),
):
    return actions.list_notifications(
        conn=db,
        viewer=viewer,
        mine=mine,
        decision_id=decision_id,
        status=status,
    )


@router.post("/{notification_id}/transition", response_model=Notification)
def transition_notification(
    notification_id: str,
    req: TransitionRequest,
    db: sqlite3.Connection = Depends(get_db),
    viewer: Employee = Depends(require_user),
):
    return actions.transition(
        conn=db,
        notification_id=notification_id,
        viewer=viewer,
        to_status=req.to,
        note=req.note,
    )


@router.post("/{notification_id}/resolve", response_model=Notification)
def resolve_notification(
    notification_id: str,
    req: ResolveRequest,
    db: sqlite3.Connection = Depends(get_db),
    viewer: Employee = Depends(require_user),
):
    return actions.resolve(
        conn=db,
        notification_id=notification_id,
        viewer=viewer,
        action=req.action,
        note=req.note,
    )


@router.post("/{notification_id}/view", response_model=Notification)
def view_notification(
    notification_id: str,
    db: sqlite3.Connection = Depends(get_db),
    viewer: Employee = Depends(require_user),
):
    return actions.mark_viewed(
        conn=db,
        notification_id=notification_id,
        viewer=viewer,
    )
