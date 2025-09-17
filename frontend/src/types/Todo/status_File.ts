export interface StatusFile {
  name: string;
  file_name: string; // Link field to File doctype
  status: string; // Select field with options: Nháp, Chờ duyệt, Đã duyệt
  creation: string;
  modified: string;
}

export type FileStatus = 'Nháp' | 'Chờ duyệt' | 'Đã duyệt';

export interface FileStatusColors {
  [key: string]: {
    bg: string;
    text: string;
  };
}