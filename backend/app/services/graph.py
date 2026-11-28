"""Program graph service: nodes, directed dependency edges, and visibility redaction."""
from __future__ import annotations

import sqlite3

from app.schemas import Employee, GraphEdge, GraphNode, ProgramGraph
from app.services import visibility
from app.services.errors import ApiError


def program_graph(conn: sqlite3.Connection, program_id: str, viewer: Employee) -> ProgramGraph:
    """Build directed dependency graph for a program with impact flowing prerequisite -> dependent."""
    # 1. Fetch work items of the program
    cur_nodes = conn.execute(
        """SELECT * FROM work_items
           WHERE program_id = ?
           ORDER BY work_id ASC""",
        (program_id,),
    )
    node_rows = [dict(r) for r in cur_nodes.fetchall()]
    if not node_rows:
        raise ApiError(404, "not_found", f"Program {program_id} not found or has no work items")

    work_id_set = {r["work_id"] for r in node_rows}

    # 2. Look up stored impacts for these work items across processed decisions
    # To determine impact_kind ('root', 'direct', 'indirect')
    cur_impacts = conn.execute(
        f"""SELECT work_id, kind FROM decision_impacts
            WHERE work_id IN ({','.join(['?']*len(work_id_set))})""",
        list(work_id_set),
    )
    # If multiple decisions impacted the item, 'root' takes precedence, then 'direct', then 'indirect'
    kind_rank = {"root": 3, "direct": 2, "indirect": 1}
    impact_kinds: dict[str, str] = {}
    for r in cur_impacts.fetchall():
        wid = r["work_id"]
        k = r["kind"]
        if wid not in impact_kinds or kind_rank.get(k, 0) > kind_rank.get(impact_kinds[wid], 0):
            impact_kinds[wid] = k

    nodes: list[GraphNode] = []
    for r in node_rows:
        wid = r["work_id"]
        deliverable = r["deliverable"] or ""
        label = f"{wid}: {deliverable}"
        nodes.append(
            GraphNode(
                id=wid,
                label=label,
                status=r["status"],
                owner_id=r["owner_id"],
                team=r["team"],
                visibility=r["visibility"],
                impact_kind=impact_kinds.get(wid),
            )
        )

    # 3. Fetch dependencies where BOTH dependent and prerequisite are within this program
    # Edge direction: swap DB columns so impact flows prerequisite -> dependent
    cur_edges = conn.execute(
        """SELECT prerequisite_work_id, dependent_work_id, relationship
           FROM dependencies
           WHERE prerequisite_work_id IN ({wids}) AND dependent_work_id IN ({wids})
           ORDER BY prerequisite_work_id ASC, dependent_work_id ASC""".format(
            wids=",".join(["?"] * len(work_id_set))
        ),
        list(work_id_set) * 2,
    )
    edges: list[GraphEdge] = [
        GraphEdge(
            source=r["prerequisite_work_id"],
            target=r["dependent_work_id"],
            relationship=r["relationship"] or "requires",
        )
        for r in cur_edges.fetchall()
    ]

    raw_graph = ProgramGraph(
        program_id=program_id,
        nodes=nodes,
        edges=edges,
    )

    # 4. Restructure / redact nodes for viewers without clearance
    return visibility.restrict_graph(raw_graph, viewer)
