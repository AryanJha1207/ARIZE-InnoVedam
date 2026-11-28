"""Verified PS02_Ripple_Effect.xlsx dataset snapshot for B3 standalone tests."""
from __future__ import annotations

from dataclasses import dataclass
from typing import Any

EMPLOYEES_CSV = """employee_id,team,role,manager_id,clearance
E001,Product,Manager,,Internal
E002,Product,Specialist,E001,Internal
E003,Product,Associate,E001,Internal
E004,Engineering,Manager,,Internal
E005,Engineering,Specialist,E004,Internal
E006,Engineering,Associate,E004,Internal
E007,Design,Manager,,Internal
E008,Design,Specialist,E007,Internal
E009,Design,Associate,E007,Internal
E010,Marketing,Manager,,Internal
E011,Marketing,Specialist,E010,Internal
E012,Marketing,Associate,E010,Internal
E013,Sales,Manager,,Internal
E014,Sales,Specialist,E013,Internal
E015,Sales,Associate,E013,Internal
E016,Support,Manager,,Internal
E017,Support,Specialist,E016,Internal
E018,Support,Associate,E016,Internal
E019,Finance,Manager,,Confidential
E020,Finance,Specialist,E019,Confidential
E021,Finance,Associate,E019,Confidential
E022,Legal,Manager,,Confidential
E023,Legal,Specialist,E022,Confidential
E024,Legal,Associate,E022,Confidential
E025,Operations,Manager,,Internal
E026,Operations,Specialist,E025,Internal
E027,Operations,Associate,E025,Internal
E028,Security,Manager,,Confidential
E029,Security,Specialist,E028,Confidential
E030,Security,Associate,E028,Confidential"""

WORK_ITEMS_CSV = """work_id,program_id,deliverable,owner_id,team,status,due_date,visibility
W001,P001,Scope,E003,Product,Open,2026-09-08,Internal
W002,P001,Build,E006,Engineering,Open,2026-09-09,Internal
W003,P001,QA,E006,Engineering,Open,2026-09-10,Internal
W004,P001,Launch assets,E012,Marketing,Open,2026-09-11,Internal
W005,P001,Sales enablement,E014,Sales,Open,2026-09-12,Internal
W006,P001,Support training,E017,Support,Open,2026-09-13,Internal
W007,P001,Budget,E020,Finance,Open,2026-09-14,Confidential
W008,P001,Contract,E024,Legal,Open,2026-09-15,Confidential
W009,P001,Delivery,E026,Operations,Open,2026-09-16,Internal
W010,P001,Security review,E029,Security,Open,2026-09-17,Confidential
W011,P002,Scope,E002,Product,Open,2026-09-11,Internal
W012,P002,Build,E006,Engineering,Open,2026-09-12,Internal
W013,P002,QA,E005,Engineering,Open,2026-09-13,Internal
W014,P002,Launch assets,E012,Marketing,Open,2026-09-14,Internal
W015,P002,Sales enablement,E015,Sales,Open,2026-09-15,Internal
W016,P002,Support training,E017,Support,Open,2026-09-16,Internal
W017,P002,Budget,E021,Finance,Open,2026-09-17,Confidential
W018,P002,Contract,E023,Legal,Open,2026-09-18,Confidential
W019,P002,Delivery,E027,Operations,Open,2026-09-19,Internal
W020,P002,Security review,E030,Security,Open,2026-09-20,Confidential
W021,P003,Scope,E003,Product,Open,2026-09-14,Internal
W022,P003,Build,E005,Engineering,Open,2026-09-15,Internal
W023,P003,QA,E005,Engineering,Open,2026-09-16,Internal
W024,P003,Launch assets,E012,Marketing,Open,2026-09-17,Internal
W025,P003,Sales enablement,E015,Sales,Open,2026-09-18,Internal
W026,P003,Support training,E018,Support,Open,2026-09-19,Internal
W027,P003,Budget,E020,Finance,Open,2026-09-20,Confidential
W028,P003,Contract,E024,Legal,Open,2026-09-21,Confidential
W029,P003,Delivery,E026,Operations,Open,2026-09-22,Internal
W030,P003,Security review,E030,Security,Open,2026-09-23,Confidential
W031,P004,Scope,E003,Product,Open,2026-09-17,Internal
W032,P004,Build,E006,Engineering,Open,2026-09-18,Internal
W033,P004,QA,E005,Engineering,Open,2026-09-19,Internal
W034,P004,Launch assets,E012,Marketing,Open,2026-09-20,Internal
W035,P004,Sales enablement,E015,Sales,Open,2026-09-21,Internal
W036,P004,Support training,E017,Support,Open,2026-09-22,Internal
W037,P004,Budget,E021,Finance,Open,2026-09-23,Confidential
W038,P004,Contract,E023,Legal,Open,2026-09-24,Confidential
W039,P004,Delivery,E026,Operations,Open,2026-09-25,Internal
W040,P004,Security review,E030,Security,Closed,2026-09-26,Confidential
W041,P005,Scope,E003,Product,Open,2026-09-20,Internal
W042,P005,Build,E006,Engineering,Open,2026-09-21,Internal
W043,P005,QA,E005,Engineering,Open,2026-09-22,Internal
W044,P005,Launch assets,E011,Marketing,Open,2026-09-23,Internal
W045,P005,Sales enablement,E014,Sales,Open,2026-09-24,Internal
W046,P005,Support training,E018,Support,Open,2026-09-25,Internal
W047,P005,Budget,E021,Finance,Open,2026-09-26,Confidential
W048,P005,Contract,E023,Legal,Open,2026-09-27,Confidential
W049,P005,Delivery,E027,Operations,Closed,2026-09-28,Internal
W050,P005,Security review,E029,Security,Open,2026-09-29,Confidential
W051,P006,Scope,E002,Product,Open,2026-09-23,Internal
W052,P006,Build,E006,Engineering,Open,2026-09-24,Internal
W053,P006,QA,E006,Engineering,Open,2026-09-25,Internal
W054,P006,Launch assets,E012,Marketing,Open,2026-09-26,Internal
W055,P006,Sales enablement,E014,Sales,Open,2026-09-27,Internal
W056,P006,Support training,E017,Support,Open,2026-09-28,Internal
W057,P006,Budget,E021,Finance,Open,2026-09-29,Confidential
W058,P006,Contract,E023,Legal,Closed,2026-09-30,Confidential
W059,P006,Delivery,E027,Operations,Open,2026-10-01,Internal
W060,P006,Security review,E029,Security,Open,2026-10-02,Confidential
W061,P007,Scope,E003,Product,Open,2026-09-26,Internal
W062,P007,Build,E006,Engineering,Open,2026-09-27,Internal
W063,P007,QA,E005,Engineering,Open,2026-09-28,Internal
W064,P007,Launch assets,E011,Marketing,Open,2026-09-29,Internal
W065,P007,Sales enablement,E015,Sales,Open,2026-09-30,Internal
W066,P007,Support training,E017,Support,Open,2026-10-01,Internal
W067,P007,Budget,E021,Finance,Closed,2026-10-02,Confidential
W068,P007,Contract,E024,Legal,Open,2026-10-03,Confidential
W069,P007,Delivery,E026,Operations,Open,2026-10-04,Internal
W070,P007,Security review,E029,Security,Open,2026-10-05,Confidential
W071,P008,Scope,E002,Product,Open,2026-09-29,Internal
W072,P008,Build,E005,Engineering,Open,2026-09-30,Internal
W073,P008,QA,E006,Engineering,Open,2026-10-01,Internal
W074,P008,Launch assets,E012,Marketing,Open,2026-10-02,Internal
W075,P008,Sales enablement,E015,Sales,Open,2026-10-03,Internal
W076,P008,Support training,E017,Support,Closed,2026-10-04,Internal
W077,P008,Budget,E020,Finance,Open,2026-10-05,Confidential
W078,P008,Contract,E023,Legal,Open,2026-10-06,Confidential
W079,P008,Delivery,E027,Operations,Open,2026-10-07,Internal
W080,P008,Security review,E030,Security,Open,2026-10-08,Confidential
W081,P009,Scope,E002,Product,Open,2026-10-02,Internal
W082,P009,Build,E005,Engineering,Open,2026-10-03,Internal
W083,P009,QA,E006,Engineering,Open,2026-10-04,Internal
W084,P009,Launch assets,E012,Marketing,Open,2026-10-05,Internal
W085,P009,Sales enablement,E014,Sales,Closed,2026-10-06,Internal
W086,P009,Support training,E018,Support,Open,2026-10-07,Internal
W087,P009,Budget,E021,Finance,Open,2026-10-08,Confidential
W088,P009,Contract,E024,Legal,Open,2026-10-09,Confidential
W089,P009,Delivery,E026,Operations,Open,2026-10-10,Internal
W090,P009,Security review,E029,Security,Open,2026-10-11,Confidential
W091,P010,Scope,E002,Product,Open,2026-10-05,Internal
W092,P010,Build,E005,Engineering,Open,2026-10-06,Internal
W093,P010,QA,E006,Engineering,Open,2026-10-07,Internal
W094,P010,Launch assets,E011,Marketing,Closed,2026-10-08,Internal
W095,P010,Sales enablement,E015,Sales,Open,2026-10-09,Internal
W096,P010,Support training,E018,Support,Open,2026-10-10,Internal
W097,P010,Budget,E020,Finance,Open,2026-10-11,Confidential
W098,P010,Contract,E023,Legal,Open,2026-10-12,Confidential
W099,P010,Delivery,E027,Operations,Open,2026-10-13,Internal
W100,P010,Security review,E030,Security,Open,2026-10-14,Confidential
W101,P011,Scope,E002,Product,Open,2026-10-08,Internal
W102,P011,Build,E005,Engineering,Open,2026-10-09,Internal
W103,P011,QA,E005,Engineering,Closed,2026-10-10,Internal
W104,P011,Launch assets,E012,Marketing,Open,2026-10-11,Internal
W105,P011,Sales enablement,E014,Sales,Open,2026-10-12,Internal
W106,P011,Support training,E018,Support,Open,2026-10-13,Internal
W107,P011,Budget,E021,Finance,Open,2026-10-14,Confidential
W108,P011,Contract,E024,Legal,Open,2026-10-15,Confidential
W109,P011,Delivery,E027,Operations,Open,2026-10-16,Internal
W110,P011,Security review,E029,Security,Open,2026-10-17,Confidential
W111,P012,Scope,E003,Product,Open,2026-10-11,Internal
W112,P012,Build,E005,Engineering,Closed,2026-10-12,Internal
W113,P012,QA,E005,Engineering,Open,2026-10-13,Internal
W114,P012,Launch assets,E011,Marketing,Open,2026-10-14,Internal
W115,P012,Sales enablement,E014,Sales,Open,2026-10-15,Internal
W116,P012,Support training,E018,Support,Open,2026-10-16,Internal
W117,P012,Budget,E021,Finance,Open,2026-10-17,Confidential
W118,P012,Contract,E023,Legal,Open,2026-10-18,Confidential
W119,P012,Delivery,E027,Operations,Open,2026-10-19,Internal
W120,P012,Security review,E029,Security,Open,2026-10-20,Confidential"""

DEPENDENCIES_CSV = """dependent_work_id,prerequisite_work_id,relationship
W002,W001,requires
W003,W002,requires
W004,W001,requires
W005,W004,requires
W006,W002,requires
W008,W007,requires
W009,W003,requires
W009,W008,requires
W010,W002,requires
W004,W010,requires
W006,W004,requires
W012,W011,requires
W013,W012,requires
W014,W011,requires
W015,W014,requires
W016,W012,requires
W018,W017,requires
W019,W013,requires
W019,W018,requires
W020,W012,requires
W014,W020,requires
W016,W014,requires
W022,W021,requires
W023,W022,requires
W024,W021,requires
W025,W024,requires
W026,W022,requires
W028,W027,requires
W029,W023,requires
W029,W028,requires
W030,W022,requires
W024,W030,requires
W026,W024,requires
W032,W031,requires
W033,W032,requires
W034,W031,requires
W035,W034,requires
W036,W032,requires
W038,W037,requires
W039,W033,requires
W039,W038,requires
W040,W032,requires
W034,W040,requires
W036,W034,requires
W042,W041,requires
W043,W042,requires
W044,W041,requires
W045,W044,requires
W046,W042,requires
W048,W047,requires
W049,W043,requires
W049,W048,requires
W050,W042,requires
W044,W050,requires
W046,W044,requires
W052,W051,requires
W053,W052,requires
W054,W051,requires
W055,W054,requires
W056,W052,requires
W058,W057,requires
W059,W053,requires
W059,W058,requires
W060,W052,requires
W054,W060,requires
W056,W054,requires
W062,W061,requires
W063,W062,requires
W064,W061,requires
W065,W064,requires
W066,W062,requires
W068,W067,requires
W069,W063,requires
W069,W068,requires
W070,W062,requires
W064,W070,requires
W066,W064,requires
W072,W071,requires
W073,W072,requires
W074,W071,requires
W075,W074,requires
W076,W072,requires
W078,W077,requires
W079,W073,requires
W079,W078,requires
W080,W072,requires
W074,W080,requires
W076,W074,requires
W082,W081,requires
W083,W082,requires
W084,W081,requires
W085,W084,requires
W086,W082,requires
W088,W087,requires
W089,W083,requires
W089,W088,requires
W090,W082,requires
W084,W090,requires
W086,W084,requires
W092,W091,requires
W093,W092,requires
W094,W091,requires
W095,W094,requires
W096,W092,requires
W098,W097,requires
W099,W093,requires
W099,W098,requires
W100,W092,requires
W094,W100,requires
W096,W094,requires
W102,W101,requires
W103,W102,requires
W104,W101,requires
W105,W104,requires
W106,W102,requires
W108,W107,requires
W109,W103,requires
W109,W108,requires
W110,W102,requires
W104,W110,requires
W106,W104,requires
W112,W111,requires
W113,W112,requires
W114,W111,requires
W115,W114,requires
W116,W112,requires
W118,W117,requires
W119,W113,requires
W119,W118,requires
W120,W112,requires
W114,W120,requires
W116,W114,requires"""

DECISIONS_CSV = """decision_id,timestamp,program_id,root_work_id,decider_id,decision_type,status,visibility,reverses_id,decision_text
B001,2026-09-20 10:00:00,P001,W002,E006,Budget revision,Approved,Internal,,Budget revision: Build for program 01; apply revised operational instruction.
B002,2026-09-20 11:00:00,P002,W011,E002,Budget revision,Approved,Internal,,Budget revision: Scope for program 02; reassess allocated resources.
B003,2026-09-21 09:00:00,P003,W030,E030,Budget revision,Approved,Confidential,,Budget revision: Security review for program 03; apply revised operational instruction.
B004,2026-09-21 10:00:00,P004,W031,E003,Budget revision,Approved,Internal,,Budget revision: Scope for program 04; move milestone by 5 working days.
B005,2026-09-21 11:00:00,P005,W044,E011,Reschedule,Approved,Internal,,Reschedule: Launch assets for program 05; apply revised operational instruction.
B006,2026-09-22 09:00:00,P006,W051,E002,Cancel,Approved,Internal,,Cancel: Scope for program 06; revise agreed deliverable and review obligations.
B007,2026-09-22 10:00:00,P007,W068,E024,Suspend,Approved,Confidential,,Suspend: Contract for program 07; apply revised operational instruction.
B008,2026-09-22 11:00:00,P008,W080,E030,Suspend,Approved,Confidential,,Suspend: Security review for program 08; move milestone by 5 working days.
B009,2026-09-23 09:00:00,P009,W081,E002,Reschedule,Draft,Internal,,Reschedule: Scope for program 09; apply revised operational instruction.
B010,2026-09-23 10:00:00,P008,W080,E030,Reverse,Approved,Confidential,B008,Reverse: Security review for program 08; reverse B008 and withdraw prior instructions.
B011,2026-09-23 11:00:00,P011,W110,E029,Suspend,Approved,Confidential,,Suspend: Security review for program 11; reassess allocated resources.
B012,2026-09-24 09:00:00,P012,W111,E003,Suspend,Approved,Internal,,Suspend: Scope for program 12; apply revised operational instruction.
B013,2026-09-24 10:00:00,P001,W002,E006,Budget revision,Approved,Internal,,Budget revision: Build for program 01; move milestone by 5 working days.
B014,2026-09-24 11:00:00,P002,W014,E012,Budget revision,Approved,Internal,,Budget revision: Launch assets for program 02; move milestone by 5 working days.
B015,2026-09-25 09:00:00,P003,W028,E024,Scope change,Approved,Confidential,,Scope change: Contract for program 03; revise agreed deliverable and review obligations.
B016,2026-09-25 10:00:00,P004,W034,E012,Budget revision,Approved,Internal,,Budget revision: Launch assets for program 04; revise agreed deliverable and review obligations.
B017,2026-09-25 11:00:00,P005,W041,E003,Reschedule,Approved,Internal,,Reschedule: Scope for program 05; apply revised operational instruction.
B018,2026-09-26 09:00:00,P006,W060,E029,Budget revision,Draft,Confidential,,Budget revision: Security review for program 06; move milestone by 5 working days.
B019,2026-09-26 10:00:00,P007,W068,E024,Suspend,Approved,Confidential,,Suspend: Contract for program 07; apply revised operational instruction.
B020,2026-09-26 11:00:00,P007,W068,E024,Reverse,Approved,Confidential,B019,Reverse: Contract for program 07; reverse B019 and withdraw prior instructions.
B021,2026-09-27 09:00:00,P009,W088,E024,Reschedule,Approved,Confidential,,Reschedule: Contract for program 09; move milestone by 5 working days.
B022,2026-09-27 10:00:00,P010,W092,E005,Budget revision,Approved,Internal,,Budget revision: Build for program 10; move milestone by 5 working days.
B023,2026-09-27 11:00:00,P011,W102,E005,Budget revision,Approved,Internal,,Budget revision: Build for program 11; move milestone by 5 working days.
B024,2026-09-28 09:00:00,P012,W117,E021,Cancel,Approved,Confidential,,Cancel: Budget for program 12; reassess allocated resources.
B025,2026-09-28 10:00:00,P001,W008,E024,Reschedule,Approved,Confidential,,Reschedule: Contract for program 01; apply revised operational instruction.
B026,2026-09-28 11:00:00,P002,W020,E030,Scope change,Approved,Confidential,,Scope change: Security review for program 02; apply revised operational instruction.
B027,2026-09-29 09:00:00,P003,W024,E012,Suspend,Draft,Internal,,Suspend: Launch assets for program 03; move milestone by 5 working days.
B028,2026-09-29 10:00:00,P004,W040,E030,Cancel,Approved,Confidential,,Cancel: Security review for program 04; apply revised operational instruction.
B029,2026-09-29 11:00:00,P005,W048,E023,Cancel,Approved,Confidential,,Cancel: Contract for program 05; revise agreed deliverable and review obligations.
B030,2026-09-30 09:00:00,P005,W048,E023,Reverse,Approved,Confidential,B029,Reverse: Contract for program 05; reverse B029 and withdraw prior instructions.
B031,2026-09-30 10:00:00,P007,W067,E021,Suspend,Approved,Confidential,,Suspend: Budget for program 07; reassess allocated resources.
B032,2026-09-30 11:00:00,P008,W077,E020,Scope change,Approved,Confidential,,Scope change: Budget for program 08; revise agreed deliverable and review obligations.
B033,2026-10-01 09:00:00,P009,W082,E005,Scope change,Approved,Internal,,Scope change: Build for program 09; revise agreed deliverable and review obligations.
B034,2026-10-01 10:00:00,P010,W100,E030,Budget revision,Approved,Confidential,,Budget revision: Security review for program 10; move milestone by 5 working days.
B035,2026-10-01 11:00:00,P011,W102,E005,Budget revision,Approved,Internal,,Budget revision: Build for program 11; apply revised operational instruction.
B036,2026-10-02 09:00:00,P012,W118,E023,Reschedule,Draft,Confidential,,Reschedule: Contract for program 12; reassess allocated resources.
B037,2026-10-02 10:00:00,P001,W002,E006,Reschedule,Approved,Internal,,Reschedule: Build for program 01; revise agreed deliverable and review obligations.
B038,2026-10-02 11:00:00,P002,W014,E012,Suspend,Approved,Internal,,Suspend: Launch assets for program 02; apply revised operational instruction.
B039,2026-10-03 09:00:00,P003,W027,E020,Reschedule,Approved,Confidential,,Reschedule: Budget for program 03; apply revised operational instruction.
B040,2026-10-03 10:00:00,P003,W027,E020,Reverse,Approved,Confidential,B039,Reverse: Budget for program 03; reverse B039 and withdraw prior instructions.
B041,2026-10-03 11:00:00,P005,W048,E023,Budget revision,Approved,Confidential,,Budget revision: Contract for program 05; move milestone by 5 working days.
B042,2026-10-04 09:00:00,P006,W054,E012,Reschedule,Approved,Internal,,Reschedule: Launch assets for program 06; apply revised operational instruction.
B043,2026-10-04 10:00:00,P007,W062,E006,Cancel,Approved,Internal,,Cancel: Build for program 07; apply revised operational instruction.
B044,2026-10-04 11:00:00,P008,W074,E012,Suspend,Approved,Internal,,Suspend: Launch assets for program 08; revise agreed deliverable and review obligations.
B045,2026-10-05 09:00:00,P009,W088,E024,Suspend,Draft,Confidential,,Suspend: Contract for program 09; revise agreed deliverable and review obligations.
B046,2026-10-05 10:00:00,P010,W091,E002,Suspend,Approved,Internal,,Suspend: Scope for program 10; reassess allocated resources.
B047,2026-10-05 11:00:00,P011,W102,E005,Budget revision,Approved,Internal,,Budget revision: Build for program 11; revise agreed deliverable and review obligations.
B048,2026-10-06 09:00:00,P012,W118,E023,Budget revision,Approved,Confidential,,Budget revision: Contract for program 12; revise agreed deliverable and review obligations.
B049,2026-10-06 10:00:00,P001,W001,E003,Reschedule,Approved,Internal,,Reschedule: Scope for program 01; move milestone by 5 working days.
B050,2026-10-06 11:00:00,P001,W001,E003,Reverse,Approved,Internal,B049,Reverse: Scope for program 01; reverse B049 and withdraw prior instructions.
B051,2026-10-07 09:00:00,P003,W022,E005,Cancel,Approved,Internal,,Cancel: Build for program 03; apply revised operational instruction.
B052,2026-10-07 10:00:00,P004,W032,E006,Scope change,Approved,Internal,,Scope change: Build for program 04; revise agreed deliverable and review obligations.
B053,2026-10-07 11:00:00,P005,W047,E021,Scope change,Approved,Confidential,,Scope change: Budget for program 05; move milestone by 5 working days.
B054,2026-10-08 09:00:00,P006,W054,E012,Reschedule,Draft,Internal,,Reschedule: Launch assets for program 06; reassess allocated resources.
B055,2026-10-08 10:00:00,P007,W068,E024,Scope change,Approved,Confidential,,Scope change: Contract for program 07; apply revised operational instruction.
B056,2026-10-08 11:00:00,P008,W074,E012,Scope change,Approved,Internal,,Scope change: Launch assets for program 08; reassess allocated resources.
B057,2026-10-09 09:00:00,P009,W081,E002,Suspend,Approved,Internal,,Suspend: Scope for program 09; apply revised operational instruction.
B058,2026-10-09 10:00:00,P010,W092,E005,Budget revision,Approved,Internal,,Budget revision: Build for program 10; apply revised operational instruction.
B059,2026-10-09 11:00:00,P011,W107,E021,Budget revision,Approved,Confidential,,Budget revision: Budget for program 11; reassess allocated resources.
B060,2026-10-10 09:00:00,P011,W107,E021,Reverse,Approved,Confidential,B059,Reverse: Budget for program 11; reverse B059 and withdraw prior instructions."""


def _parse_csv(text: str) -> list[dict[str, Any]]:
    import csv
    import io

    reader = csv.DictReader(io.StringIO(text.strip()))
    rows: list[dict[str, Any]] = []
    for row in reader:
        cleaned = {k: (v if v != "" else None) for k, v in row.items()}
        rows.append(cleaned)
    return rows


@dataclass
class MockOrg:
    """Lightweight Org stand-in matching B1's Org interface for B3 unit tests."""

    employees: dict[str, dict[str, Any]]
    work: dict[str, dict[str, Any]]
    dependencies: list[tuple[str, str]]
    decisions: dict[str, dict[str, Any]]


def load_mock_org() -> MockOrg:
    employees = {r["employee_id"]: r for r in _parse_csv(EMPLOYEES_CSV)}
    work = {r["work_id"]: r for r in _parse_csv(WORK_ITEMS_CSV)}
    dependencies = [
        (r["dependent_work_id"], r["prerequisite_work_id"])
        for r in _parse_csv(DEPENDENCIES_CSV)
    ]
    decisions = {r["decision_id"]: r for r in _parse_csv(DECISIONS_CSV)}
    return MockOrg(
        employees=employees,
        work=work,
        dependencies=dependencies,
        decisions=decisions,
    )
