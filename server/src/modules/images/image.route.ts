import { Router } from 'express';
import { notFound } from '@common/errors/httpException';
import { imageService } from '@common/services/image.service';

export const imageRouter = Router();

// Sans connexion, car une balise <img> ne peut pas envoyer le jeton : l'identifiant, aléatoire et long, fait office de clé.
// Une photo ne change jamais d'adresse, donc le navigateur la garde et la base n'est lue qu'une fois.
imageRouter.get('/:id', async (req, res) => {
    const image = await imageService.find(req.params.id, req.query.size === 'small');
    if (!image) throw notFound('Photo introuvable');
    res.set('Cache-Control', 'private, max-age=31536000, immutable').type('webp').send(Buffer.from(image));
});
