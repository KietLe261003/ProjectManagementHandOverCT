import { useEffect } from 'react';
import { useFrappeGetDocList } from 'frappe-react-sdk';

// Test component to verify ERPNext connection
export function ERPNextConnectionTest() {
  // Test connection by fetching a simple doctype
  const { data: testData, error: testError, isLoading: testLoading } = useFrappeGetDocList(
    'DocType',
    {
      fields: ['name', 'module'],
      filters: [['name', 'in', ['Customer', 'Item', 'Sales Order']]],
      limit: 10
    }
  );

  useEffect(() => {
    if (testData) {
      console.log('ERPNext Connection Successful:', testData);
    }
    if (testError) {
      console.error('ERPNext Connection Error:', testError);
    }
  }, [testData, testError]);

  if (testLoading) {
    return (
      <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
        <p className="text-blue-800">Đang kiểm tra kết nối ERPNext...</p>
      </div>
    );
  }

  if (testError) {
    return (
      <div className="bg-red-50 border border-red-200 rounded-lg p-4">
        <h4 className="text-red-800 font-medium">Lỗi kết nối ERPNext</h4>
        <p className="text-red-600 text-sm mt-1">{testError.message}</p>
        <div className="mt-3 text-xs text-red-500">
          <p>Vui lòng kiểm tra:</p>
          <ul className="list-disc list-inside mt-1">
            <li>ERPNext server đang chạy</li>
            <li>API key và secret đúng</li>
            <li>CORS được cấu hình</li>
            <li>URL ERPNext chính xác</li>
          </ul>
        </div>
      </div>
    );
  }

  if (testData && testData.length > 0) {
    return (
      <div className="bg-green-50 border border-green-200 rounded-lg p-4">
        <h4 className="text-green-800 font-medium">✅ Kết nối ERPNext thành công</h4>
        <p className="text-green-600 text-sm mt-1">
          Tìm thấy {testData.length} doctypes: {testData.map(d => d.name).join(', ')}
        </p>
      </div>
    );
  }

  return (
    <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4">
      <h4 className="text-yellow-800 font-medium">⚠️ Cảnh báo</h4>
      <p className="text-yellow-600 text-sm mt-1">
        Không tìm thấy dữ liệu ERPNext. Vui lòng kiểm tra cấu hình.
      </p>
    </div>
  );
}