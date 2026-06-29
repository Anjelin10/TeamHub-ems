import React from 'react';

const Table = ({ headers, children }) => {
  return (
    <div className="w-full overflow-x-auto rounded-xl border border-gray-700 bg-gray-800">
      <table className="w-full text-left border-collapse">
        <thead>
          <tr className="bg-gray-900/50 border-b border-gray-700 text-gray-300 text-sm font-medium">
            {headers.map((header, index) => (
              <th key={index} className="px-6 py-4 whitespace-nowrap">
                {header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-700">
          {children}
        </tbody>
      </table>
    </div>
  );
};

export default Table;
