import os, django, boto3
os.environ.setdefault("DJANGO_SETTINGS_MODULE", "core.settings")
django.setup()
from django.conf import settings

s3 = boto3.client('s3', region_name=settings.AWS_DEFAULT_REGION, aws_access_key_id=settings.AWS_ACCESS_KEY_ID, aws_secret_access_key=settings.AWS_SECRET_ACCESS_KEY)
db = boto3.resource('dynamodb', region_name=settings.AWS_DEFAULT_REGION, aws_access_key_id=settings.AWS_ACCESS_KEY_ID, aws_secret_access_key=settings.AWS_SECRET_ACCESS_KEY)

# Delete S3 cleaned prefix
try:
    bucket = settings.BUCKET_NAME
    res = s3.list_objects_v2(Bucket=bucket, Prefix="cleaned/")
    for obj in res.get('Contents', []):
        s3.delete_object(Bucket=bucket, Key=obj['Key'])
    print("Cleared S3 cleaned/")
except Exception as e:
    print(e)

# Scan and delete DynamoDB items
try:
    table = db.Table(settings.DYNAMODB_TABLE)
    items = table.scan().get('Items', [])
    with table.batch_writer() as batch:
        for item in items:
            batch.delete_item(Key={'patient_id': item['patient_id']})
    print(f"Cleared {len(items)} items from DynamoDB")
except Exception as e:
    print(e)
