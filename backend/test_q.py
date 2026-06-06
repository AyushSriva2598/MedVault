import os
import django
os.environ.setdefault("DJANGO_SETTINGS_MODULE", "config.settings")
django.setup()
from django.conf import settings
import boto3
import json

s3_client = boto3.client(
    's3',
    aws_access_key_id=settings.AWS_ACCESS_KEY_ID,
    aws_secret_access_key=settings.AWS_SECRET_ACCESS_KEY,
    region_name=settings.AWS_DEFAULT_REGION
)
quarantine_list = []
response = s3_client.list_objects_v2(Bucket=settings.BUCKET_NAME, Prefix="quarantine/")
print("Objects:", [o['Key'] for o in response.get('Contents', [])])
for obj in response.get('Contents', []):
  key = obj['Key']
  if not key.endswith('.json'):
    continue
  res = s3_client.get_object(Bucket=settings.BUCKET_NAME, Key=key)
  records = json.loads(res['Body'].read().decode('utf-8'))
  print(f"Loaded {len(records)} from {key}")
