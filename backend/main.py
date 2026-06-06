# =====================================================================
# MedVault Platform — Django Command Line Launcher
# =====================================================================

import sys
import os
import subprocess

def run():
    print("Redirecting to Django manager on port 8000...")
    cwd = os.path.dirname(os.path.abspath(__file__))
    manage_path = os.path.join(cwd, "manage.py")
    
    # Execute manage.py runserver
    subprocess.run([sys.executable, manage_path, "runserver", "8000"])

if __name__ == "__main__":
    run()
