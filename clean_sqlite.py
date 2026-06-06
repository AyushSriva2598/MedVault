import re

with open("backend/api/views.py", "r") as f:
    content = f.read()

# 1. Clean dashboard_metrics_view SQLite sum and replace it with DynamoDB scan
dash_sqlite = r'''  # Now read aggregate analytics and uploads list from DB
  conn = get_db_connection\(\)
  cursor = conn\.cursor\(\)
  .*?
  conn\.close\(\)'''

dash_dynamo = '''  # Fetch aggregates from DynamoDB
  dynamo = get_dynamo_resource()
  agg = {"sum_total": 0, "sum_validated": 0, "sum_quarantined": 0, "sum_corrections": 0, "avg_compliance": 100.0}
  recent_activity = []
  if dynamo:
    try:
      table = dynamo.Table(get_table_name("telemetry"))
      response = table.scan()
      items = response.get('Items', [])
      for r in items:
        agg["sum_total"] += int(r.get("total_records", 0))
        agg["sum_validated"] += int(r.get("validated_records", 0))
        agg["sum_quarantined"] += int(r.get("quarantined_records", 0))
        agg["sum_corrections"] += int(r.get("schema_corrections", 0))
      
      if items:
        agg["avg_compliance"] = sum(float(r.get("data_quality_score", 100.0)) for r in items) / len(items)
      
      # Sort items by timestamp desc
      items.sort(key=lambda x: x.get("timestamp", ""), reverse=True)
      for r in items[:5]:
        recent_activity.append({
            "name": r.get("filename", ""),
            "status": "validated" if int(r.get("quarantined_records", 0)) == 0 else "quarantined",
            "records": int(r.get("total_records", 0)),
            "time": r.get("timestamp", ""),
            "last_accessed": r.get("last_accessed", ""),
            "user": "admin"
        })
    except Exception as e:
      print("DynamoDB aggregate failed:", e)'''

content = re.sub(dash_sqlite, dash_dynamo, content, flags=re.DOTALL)

# 2. Clean sql_query_view
sql_sqlite = r'''    try:
      conn = get_db_connection\(\)
      cursor = conn\.cursor\(\)
      cursor\.execute\(query_str\)
      rows_data = cursor\.fetchall\(\)
      columns = \[desc\[0\] for desc in cursor\.description\] if cursor\.description else \[\]
      rows = \[list\(r\) for r in rows_data\]
      conn\.close\(\)
      
      # Column-level Data Masking for Analysts
      if user\.get\("role"\) == 'analyst':
        restricted_cols = \['patient_id', 'ssn_masked', 'mrn_masked', 'name_hash', 'id', 'patient_name', 'ssn', 'mrn'\]
        col_indices = \[i for i, col in enumerate\(columns\) if col\.lower\(\) in restricted_cols\]
        for row in rows:
          for idx in col_indices:
            row\[idx\] = "\*\*\*REDACTED\*\*\*"
            
      execution_time_ms = int\(\(time\.time\(\) - start_time\) \* 1000\)
      
      return JsonResponse\(\{
          "columns": columns,
          "rows": rows,
          "query_execution_id": f"sqlite_query_\{int\(time\.time\(\)\)\}",
          "execution_time_ms": max\(execution_time_ms, 1\)
      \}\)
    except Exception as e:
      # If patient_records is query-able but might be empty, let's return clean empty results or query error
      execution_time_ms = int\(\(time\.time\(\) - start_time\) \* 1000\)
      return JsonResponse\(\{
          "columns": \["error"\],
          "rows": \[\[str\(e\)\]\],
          "query_execution_id": f"sqlite_query_err_\{int\(time\.time\(\)\)\}",
          "execution_time_ms": max\(execution_time_ms, 1\)
      \}, status=400\)'''

sql_dynamo = '''    return JsonResponse({"detail": "Demo Mode is disabled. Athena is required for SQL querying."}, status=400)'''

content = re.sub(sql_sqlite, sql_dynamo, content, flags=re.DOTALL)

with open("backend/api/views.py", "w") as f:
    f.write(content)
