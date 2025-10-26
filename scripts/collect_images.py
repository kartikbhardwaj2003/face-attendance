# scripts/collect_images.py
import cv2
import pandas as pd
from pathlib import Path

def collect_for_person(name, person_id, out_root='data/images', num=20):
    out_root = Path(out_root)
    out_root.mkdir(parents=True, exist_ok=True)
    cap = cv2.VideoCapture(0)
    count = 0
    csv_path = out_root.parent / 'known_faces.csv'
    print("Press 'c' to capture, 'q' to quit.")
    while count < num:
        _, frame = cap.read()
        cv2.imshow('Collect', frame)
        k = cv2.waitKey(1)
        if k & 0xFF == ord('c'):
            fname = f"{person_id}_{name}_{count}.jpg"
            p = out_root / fname
            cv2.imwrite(str(p), frame)
            df = pd.DataFrame([[person_id, name, str(p)]], columns=['id','name','image_path'])
            if csv_path.exists():
                df.to_csv(csv_path, mode='a', header=False, index=False)
            else:
                df.to_csv(csv_path, index=False)
            print('Saved', p)
            count += 1
        elif k & 0xFF == ord('q'):
            break
    cap.release()
    cv2.destroyAllWindows()

if __name__ == '__main__':
    collect_for_person('Test', 't001', num=10)
