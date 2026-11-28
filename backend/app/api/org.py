"""Public and authenticated org routes."""
from fastapi import APIRouter

from app.schemas import Employee
from app.services.orgcache import workbook_employee_list

public_router = APIRouter(prefix="/api")
router = APIRouter(prefix="/api")


@public_router.get("/health")
def health():
    return {"ok": True}


@public_router.get("/employees", response_model=list[Employee])
def list_employees():
    return workbook_employee_list()
