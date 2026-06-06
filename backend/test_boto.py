import os, boto3, json
s3_client = boto3.client(
    's3',
    aws_access_key_id=os.environ.get('AWS_ACCESS_KEY_ID'),
    aws_secret_access_key=os.environ.get('AWS_SECRET_ACCESS_KEY'),
    region_name=os.environ.get('AWS_DEFAULT_REGION')
)
bucket = 'medvault-dev-data-lake-917714910805'
response = s3_client.list_objects_v2(Bucket=bucket, Prefix="quarantine/")
for obj in response.get('Contents', []):
  key = obj['Key']
  if key.endswith('.json'):
    res = s3_client.get_object(Bucket=bucket, Key=key)
    records = json.loads(res['Body'].read().decode('utf-8'))
    print(f"Loaded {len(records)} from {key}, first: {records[0]}")
