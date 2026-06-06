import re
with open("backend/api/views.py", "r") as f:
    content = f.read()

dash_sqlite = r'''  if settings\.DEMO_MODE:
    conn = get_db_connection\(\)
    cursor = conn\.cursor\(\)
    cursor\.execute\("SELECT \* FROM upload_analytics ORDER BY id DESC LIMIT 5"\)
    recent_uploads = cursor\.fetchall\(\)
    for r in recent_uploads:
      recent_activity\.append\(\{
          "name": r\["filename"\],
          "status": "validated" if r\["quarantined_records"\] == 0 else "quarantined",
          "records": r\["total_records"\],
          "time": r\["timestamp"\],
          "last_accessed": r\["last_accessed"\],
          "user": "admin"
      \}\)
  
    conn\.close\(\)'''

dash_dynamo = '''  if True:
    dynamo = get_dynamo_resource()
    if dynamo:
      try:
        table = dynamo.Table(get_table_name("telemetry"))
        response = table.scan(Limit=5)
        for r in response.get('Items', []):
          recent_activity.append({
              "name": r.get("filename", ""),
              "status": "validated" if int(r.get("quarantined_records", 0)) == 0 else "quarantined",
              "records": int(r.get("total_records", 0)),
              "time": r.get("timestamp", ""),
              "last_accessed": r.get("last_accessed", ""),
              "user": "admin"
          })
      except Exception:
        pass'''

content = re.sub(dash_sqlite, dash_dynamo, content, flags=re.DOTALL)

with open("backend/api/views.py", "w") as f:
    f.write(content)
