import re
with open("backend/api/views.py", "r") as f:
    content = f.read()

# audit_logs_view DEMO_MODE logic
audit_query = r'''    if settings\.DEMO_MODE:
      try:
        conn = get_db_connection\(\)
        cursor = conn\.cursor\(\)
        cursor\.execute\("SELECT \* FROM audit_logs ORDER BY id DESC LIMIT 50"\)
        rows = cursor\.fetchall\(\)
        conn\.close\(\)
        for r in rows:
          dynamic_audit\.append\(\{
              "event_time": r\["event_time"\],
              "event_name": r\["event_name"\],
              "user": r\["user"\],
              "role": r\["role"\],
              "ip_address": r\["ip_address"\],
              "resource": r\["resource"\],
              "status": r\["status"\],
              "details": r\["details"\]
          \}\)
      except Exception:
        pass'''

dynamo_audit_query = '''    if True: # Always use DynamoDB for audit logs now
      dynamo = get_dynamo_resource()
      if dynamo:
        try:
          table = dynamo.Table(get_table_name("audit-logs"))
          response = table.scan(Limit=50)
          for r in response.get('Items', []):
            dynamic_audit.append({
                "event_time": r.get("event_time", ""),
                "event_name": r.get("event_name", ""),
                "user": r.get("user", ""),
                "role": r.get("role", ""),
                "ip_address": r.get("ip_address", ""),
                "resource": r.get("resource", ""),
                "status": r.get("status", ""),
                "details": r.get("details", "")
            })
        except Exception:
          pass'''
content = re.sub(audit_query, dynamo_audit_query, content, flags=re.DOTALL)

# telemetry_view
telemetry_sqlite = r'''    if settings\.DEMO_MODE:
      conn = get_db_connection\(\)
      cursor = conn\.cursor\(\)
      cursor\.execute\("SELECT \* FROM upload_analytics ORDER BY id DESC LIMIT 10"\)
      rows = cursor\.fetchall\(\)
      conn\.close\(\)
      
      for r in rows:
        telemetry_metrics\["sync_history"\]\.append\(\{
            "dataset": r\["filename"\],
            "records": r\["total_records"\],
            "anomalies": r\["quarantined_records"\],
            "status": "Synced" if r\["quarantined_records"\] == 0 else "Quarantined"
        \}\)
        telemetry_metrics\["pipelines_executed"\] \+= 1
        telemetry_metrics\["total_records_processed"\] \+= r\["total_records"\]
        telemetry_metrics\["active_quarantines"\] \+= r\["quarantined_records"\]'''

telemetry_dynamo = '''    if True:
      dynamo = get_dynamo_resource()
      if dynamo:
        try:
          table = dynamo.Table(get_table_name("telemetry"))
          response = table.scan(Limit=10)
          for r in response.get('Items', []):
            telemetry_metrics["sync_history"].append({
                "dataset": r.get("filename", ""),
                "records": int(r.get("total_records", 0)),
                "anomalies": int(r.get("quarantined_records", 0)),
                "status": "Synced" if r.get("quarantined_records", 0) == 0 else "Quarantined"
            })
            telemetry_metrics["pipelines_executed"] += 1
            telemetry_metrics["total_records_processed"] += int(r.get("total_records", 0))
            telemetry_metrics["active_quarantines"] += int(r.get("quarantined_records", 0))
        except Exception as e:
          print("Failed DynamoDB telemetry read:", e)'''
content = re.sub(telemetry_sqlite, telemetry_dynamo, content, flags=re.DOTALL)

with open("backend/api/views.py", "w") as f:
    f.write(content)
