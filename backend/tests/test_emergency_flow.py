from .conftest import auth


def test_health_and_role_logins(client, tokens):
    health = client.get("/api/health")
    assert health.status_code == 200
    assert health.json()["status"] == "ok"
    me = client.get("/api/auth/me", headers=auth(tokens["hospital_admin"]))
    assert me.status_code == 200
    assert me.json()["role"] == "hospital_admin"
    forbidden = client.get("/api/admin/overview", headers=auth(tokens["driver"]))
    assert forbidden.status_code == 403


def test_complete_critical_emergency_flow(client, tokens):
    hospitals = client.get("/api/hospitals", headers=auth(tokens["driver"])).json()
    hospital = next(item for item in hospitals if item["code"] == "STMARYS")

    start = client.post(
        "/api/trips",
        headers=auth(tokens["driver"]),
        json={
            "hospital_id": hospital["id"],
            "severity": "critical",
            "clinical_notes": "Test emergency flow",
            "patient": {
                "name": "Test Patient",
                "age": 45,
                "gender": "Female",
                "condition": "Acute respiratory failure",
                "blood_group": "O+",
                "contact": "+91 90000 00000",
                "notes": "Oxygen support in progress.",
            },
        },
    )
    assert start.status_code == 201, start.text
    trip = start.json()
    trip_id = trip["id"]
    assert trip["status"] == "active"
    assert trip["patient"]["name"] == "Test Patient"
    assert len(trip["routes"]) == 3
    assert sum(1 for route in trip["routes"] if route["is_selected"]) == 1
    assert len(trip["junctions"]) >= 1
    assert trip["eta_minutes"] > 0

    traffic_view = client.get(f"/api/trips/{trip_id}", headers=auth(tokens["traffic"]))
    assert traffic_view.status_code == 200
    assert "patient" not in traffic_view.json()

    alerts_response = client.get("/api/traffic/alerts", headers=auth(tokens["traffic"]))
    assert alerts_response.status_code == 200
    trip_alerts = [alert for alert in alerts_response.json() if alert["trip_id"] == trip_id]
    assert trip_alerts, "Traffic alerts should be created for the new emergency"
    assert all("patient" not in alert for alert in trip_alerts)

    staff = client.get(
        f"/api/hospitals/{hospital['id']}/staff", headers=auth(tokens["hospital_admin"])
    ).json()
    doctor = next(member for member in staff if member["email"] == "doctor2@lifelane.ai")
    nurse = next(member for member in staff if member["email"] == "nurse2@lifelane.ai")
    assign = client.post(
        f"/api/trips/{trip_id}/assign-staff",
        headers=auth(tokens["hospital_admin"]),
        json={"doctor_id": doctor["id"], "nurse_id": nurse["id"]},
    )
    assert assign.status_code == 200, assign.text
    assert assign.json()["assigned_doctor"]["id"] == doctor["id"]
    assert assign.json()["readiness"] > trip["readiness"]

    accepted = client.post(
        f"/api/trips/{trip_id}/doctor-response",
        headers=auth(tokens["doctor2"]),
        json={"accept": True},
    )
    assert accepted.status_code == 200, accepted.text
    assert accepted.json()["doctor_status"] == "accepted"

    prepared = client.post(
        f"/api/trips/{trip_id}/prep",
        headers=auth(tokens["nurse2"]),
        json={"status": "ready", "note": "Resuscitation bay ready"},
    )
    assert prepared.status_code == 200, prepared.text
    assert prepared.json()["nurse_prep_status"] == "ready"

    before = client.get(f"/api/trips/{trip_id}", headers=auth(tokens["driver"])).json()
    moved = client.post(
        f"/api/trips/{trip_id}/simulate",
        headers=auth(tokens["driver"]),
        json={"progress": 0.25},
    )
    assert moved.status_code == 200, moved.text
    after = moved.json()
    assert after["distance_km"] < before["distance_km"]
    assert after["eta_minutes"] <= before["eta_minutes"]

    junction = after["junctions"][0]
    cleared = client.post(
        f"/api/traffic/trips/{trip_id}/junctions/{junction['id']}/clearance",
        headers=auth(tokens["traffic"]),
        json={"status": "cleared"},
    )
    assert cleared.status_code == 200, cleared.text
    assert cleared.json()["clearance_status"] == "cleared"

    handover = client.post(
        f"/api/trips/{trip_id}/handover",
        headers=auth(tokens["hospital_admin"]),
        json={"notes": "Patient handed over to emergency team."},
    )
    assert handover.status_code == 200, handover.text
    completed = handover.json()
    assert completed["status"] == "completed"
    assert completed["readiness"] == 100
    assert completed["handover"]["notes"] == "Patient handed over to emergency team."

    notifications = client.get("/api/notifications", headers=auth(tokens["doctor2"]))
    assert notifications.status_code == 200
    assert notifications.json()["unread"] >= 1

    overview = client.get("/api/admin/overview", headers=auth(tokens["admin"]))
    assert overview.status_code == 200
    data = overview.json()
    assert data["kpis"]["total_hospitals"] == 3
    assert data["kpis"]["total_ambulances"] >= 3
    assert "weekly" in data and len(data["weekly"]["labels"]) == 7


def test_resource_update_recalculates_readiness(client, tokens):
    hospitals = client.get("/api/hospitals", headers=auth(tokens["hospital_admin"])).json()
    hospital = next(item for item in hospitals if item["code"] == "STMARYS")
    active = client.get("/api/trips?status=active", headers=auth(tokens["hospital_admin"])).json()
    trip = next(item for item in active if item["hospital"]["id"] == hospital["id"])
    before = trip["readiness"]
    update = client.patch(
        f"/api/hospitals/{hospital['id']}/resources",
        headers=auth(tokens["hospital_admin"]),
        json={"icu_available": 0, "er_available": 0, "ventilator_available": 0},
    )
    assert update.status_code == 200, update.text
    refreshed = client.get(f"/api/trips/{trip['id']}", headers=auth(tokens["hospital_admin"])).json()
    assert refreshed["readiness"] <= before
