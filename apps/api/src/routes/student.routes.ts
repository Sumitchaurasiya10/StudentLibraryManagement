import { Router } from 'express';
import { authenticateJWT, checkPermission } from '../middlewares/auth.middleware';
import {
  createStudent,
  getStudents,
  getStudentById,
  updateStudent,
  deleteStudent,
  bulkExportStudents,
  changeStudentPassword,
} from '../controllers/student.controller';

const router = Router();

router.use(authenticateJWT);

router.post('/', checkPermission('student:create'), createStudent);
router.get('/', checkPermission('student:read'), getStudents);
router.get('/export', checkPermission('student:read'), bulkExportStudents);
router.get('/:id', checkPermission('student:read'), getStudentById);
router.put('/:id/password', checkPermission('student:write'), changeStudentPassword);
router.post('/:id/change-password', checkPermission('student:write'), changeStudentPassword);
router.put('/:id', checkPermission('student:write'), updateStudent);
router.delete('/:id', checkPermission('student:delete'), deleteStudent);

export default router;
