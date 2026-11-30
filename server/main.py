import os
from flask import Flask, request, jsonify

app = Flask(__name__)

# 用内存列表模拟存储（重启后数据会丢失，后续可接入云托管 MySQL）
dive_records = []

@app.route('/api/records', methods=['GET'])
def get_records():
    return jsonify({"code": 0, "data": dive_records})

@app.route('/api/records', methods=['POST'])
def save_records():
    global dive_records
    data = request.get_json()
    if data and 'records' in data:
        dive_records = data['records']
    return jsonify({"code": 0, "msg": "保存成功"})

@app.route('/health', methods=['GET'])
def health():
    return "OK"

if __name__ == '__main__':
    port = int(os.environ.get('PORT', 80))
    app.run(host='0.0.0.0', port=port)