import { Router } from 'express';
import { authenticateJWT, checkPermission } from '../middlewares/auth.middleware';
import {
  createStudent,
  getStudents,
  updateStudent,
  deleteStudent,
  bulkExportStudents,
} from '../controllers/student.controller';

const router = Router();

router.use(authenticateJWT);

router.post('/', checkPermission('student:create'), createStudent);
router.get('/', checkPermission('student:read'), getStudents);
router.get('/export', checkPermission('student:read'), bulkExportStudents);
router.put('/:id', checkPermission('student:write'), updateStudent);
router.delete('/:id', checkPermission('student:delete'), deleteStudent);

export default router;
