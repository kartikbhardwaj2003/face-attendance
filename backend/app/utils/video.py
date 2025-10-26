# backend/app/utils/video.py
import cv2

def stream_from_camera(source=0):
    """
    Generator: yields frames from camera.
    """
    cap = cv2.VideoCapture(source)
    while True:
        ret, frame = cap.read()
        if not ret:
            break
        yield frame
    cap.release()
