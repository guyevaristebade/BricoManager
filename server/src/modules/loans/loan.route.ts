import { Router } from 'express';
import { validateBody } from '@common/middlewares/validate.middleware';
import { borrowerController, loanController } from './loan.controller';
import { createBorrowerSchema, createLoanSchema, returnLoanSchema, updateBorrowerSchema } from './loan.dto';

export const borrowerRouter = Router();
borrowerRouter.get('/', borrowerController.findAll);
borrowerRouter.get('/:id', borrowerController.findById);
borrowerRouter.post('/', validateBody(createBorrowerSchema), borrowerController.create);
borrowerRouter.patch('/:id', validateBody(updateBorrowerSchema), borrowerController.update);
borrowerRouter.delete('/:id', borrowerController.delete);

export const loanRouter = Router();
loanRouter.get('/', loanController.findAll);
loanRouter.post('/', validateBody(createLoanSchema), loanController.create);
loanRouter.post('/:id/return', validateBody(returnLoanSchema), loanController.return);
